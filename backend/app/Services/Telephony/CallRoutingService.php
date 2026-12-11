<?php

namespace App\Services\Telephony;

use App\Enums\CallStatus;
use App\Enums\VirtualNumberPurpose;
use App\Events\CallConnected;
use App\Events\CallEnded;
use App\Events\CallFailed;
use App\Events\CallIncoming;
use App\Events\CallRinging;
use App\Events\CallTransferred;
use App\Events\DashboardMetricsUpdated;
use App\Events\EmployeeStatusUpdated;
use App\Models\Call;
use App\Models\Customer;
use App\Models\EmployeeStatus;
use App\Models\Extension;
use App\Models\Lead;
use App\Models\TelephonyAccount;
use App\Models\User;
use App\Models\VirtualNumber;
use App\Services\Audit\AuditService;
use App\Support\PhoneNormalizer;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class CallRoutingService
{
    public function __construct(
        private readonly TelephonyManager $telephony,
        private readonly CallRecordingService $recordings,
        private readonly AuditService $audit,
    ) {}

    public function initiateOutbound(User $agent, array $data): Call
    {
        $lock = Cache::lock("call:initiate:user:{$agent->id}", 8);
        if (! $lock->get()) {
            throw ValidationException::withMessages(['call' => ['Call initiation is already in progress.']]);
        }

        try {
            $hasActiveCall = Call::where('user_id', $agent->id)
                ->whereIn('status', CallStatus::activeValues())
                ->exists();

            if ($hasActiveCall) {
                throw ValidationException::withMessages(['call' => ['You already have an active call in progress.']]);
            }

            $extension = $agent->extension;
            if (! $extension || $extension->status !== 'active') {
                throw ValidationException::withMessages(['extension' => ['Agent does not have an active SIP extension.']]);
            }

            $lead = ! empty($data['lead_id'])
                ? Lead::forActor($agent)->with('customer')->findOrFail((int) $data['lead_id'])
                : null;

            $customer = $lead?->customer;
            if (! $customer && ! empty($data['customer_id'])) {
                $customer = Customer::forActor($agent)->findOrFail((int) $data['customer_id']);
            }

            if ($customer && ($customer->do_not_call || $customer->consent_status === 'revoked')) {
                throw ValidationException::withMessages(['customer' => ['Customer is marked Do-Not-Call or has revoked consent.']]);
            }

            $toNumber = PhoneNormalizer::normalize($data['to_number'] ?? $customer?->phone ?? '');
            if ($toNumber === '') {
                throw ValidationException::withMessages(['to_number' => ['A valid destination phone number is required.']]);
            }

            $account = TelephonyAccount::where('organization_id', $agent->organization_id)->firstOrFail();
            $outgoingDid = VirtualNumber::where('organization_id', $agent->organization_id)
                ->where('purpose', VirtualNumberPurpose::Outgoing->value)
                ->firstOrFail();

            $provider = $this->telephony->resolve($account);

            $recordingEnabled = (bool) config('telephony.recording_enabled', false);
            $consentRequired = (bool) config('telephony.recording_consent_required', true);
            // Do NOT treat general marketing consent_status as recording consent
            $consentAck = (bool) ($data['recording_consent_acknowledged'] ?? false);
            $consentRef = ! empty($data['recording_consent_reference'])
                ? trim((string) $data['recording_consent_reference'])
                : ($consentAck ? 'REC-CONSENT-' . strtoupper(Str::random(10)) : null);
            $recordingEligible = $recordingEnabled && (! $consentRequired || ($consentAck && $consentRef !== null));

            return DB::transaction(function () use ($agent, $lead, $customer, $extension, $outgoingDid, $account, $provider, $toNumber, $recordingEligible, $consentAck, $consentRef) {
                $call = Call::create([
                    'organization_id' => $agent->organization_id,
                    'branch_id' => $agent->branch_id,
                    'user_id' => $agent->id,
                    'customer_id' => $customer?->id,
                    'lead_id' => $lead?->id,
                    'extension_id' => $extension->id,
                    'virtual_number_id' => $outgoingDid->id,
                    'direction' => 'outbound',
                    'from_number' => $outgoingDid->phone_number,
                    'to_number' => $toNumber,
                    'status' => CallStatus::Initiated->value,
                    'started_at' => now(),
                    'recording_status' => $recordingEligible ? 'pending' : 'unavailable',
                    'recording_consent_acknowledged' => $consentAck,
                    'recording_consent_reference' => $consentRef,
                    'recording_consented_at' => $consentAck ? now() : null,
                    'is_simulated' => $provider->isSimulated(),
                ]);

                $result = $provider->initiateCall($account, $call, $outgoingDid->phone_number, $toNumber);

                $call->update([
                    'provider_call_id' => $result['provider_call_id'],
                    'status' => $result['status'],
                    'is_simulated' => $result['is_simulated'],
                ]);

                EmployeeStatus::updateOrCreate(
                    ['user_id' => $agent->id],
                    [
                        'organization_id' => $agent->organization_id,
                        'branch_id' => $agent->branch_id,
                        'status' => 'on_call',
                        'current_call_id' => $call->id,
                    ]
                );

                $this->audit->log($agent, 'call.initiated', $call, [
                    'simulated' => $call->is_simulated,
                    'recording_eligible' => $recordingEligible,
                    'consent_acknowledged' => $consentAck,
                ]);

                DB::afterCommit(function () use ($call, $agent) {
                    event(new CallRinging($call->fresh(['customer', 'extension', 'user'])));
                    event(new EmployeeStatusUpdated($agent->organization_id, $agent->branch_id, $agent->id, 'on_call', $call->id));
                    if (! $call->is_simulated) {
                        \App\Jobs\ReconcileExotelCallJob::dispatch($call->id)->delay(now()->addSeconds(30));
                    }
                });

                return $call->fresh(['customer', 'lead', 'extension', 'user', 'disposition']);
            });
        } finally {
            $lock->release();
        }
    }

    public function simulateIncoming(User $targetAgent, ?Lead $lead = null): Call
    {
        $account = TelephonyAccount::where('organization_id', $targetAgent->organization_id)->firstOrFail();
        $incomingDid = VirtualNumber::where('organization_id', $targetAgent->organization_id)
            ->where('purpose', VirtualNumberPurpose::Incoming->value)
            ->firstOrFail();

        if (! $lead) {
            $lead = Lead::forActor($targetAgent)->with('customer')->first();
        }

        $customer = $lead?->customer;
        $fromNumber = $customer?->phone ?? '+91-98000-09999';

        $call = Call::create([
            'organization_id' => $targetAgent->organization_id,
            'branch_id' => $targetAgent->branch_id,
            'user_id' => $targetAgent->id,
            'customer_id' => $customer?->id,
            'lead_id' => $lead?->id,
            'extension_id' => $targetAgent->extension?->id,
            'virtual_number_id' => $incomingDid->id,
            'provider_call_id' => 'MOCK-IN-' . strtoupper(Str::random(8)),
            'direction' => 'inbound',
            'from_number' => $fromNumber,
            'to_number' => $incomingDid->phone_number,
            'status' => CallStatus::Ringing->value,
            'started_at' => now(),
            'recording_status' => 'pending',
            'is_simulated' => true,
        ]);

        event(new CallIncoming($call->load(['customer', 'extension'])));

        return $call->load(['customer', 'lead', 'extension', 'user']);
    }

    public function routeIncomingCall(int $organizationId, string $fromNumber, string $toDid, string $providerCallId, bool $isSimulated = false): Call
    {
        $incomingDid = VirtualNumber::where('organization_id', $organizationId)
            ->where('purpose', VirtualNumberPurpose::Incoming->value)
            ->firstOrFail();

        $normalized = PhoneNormalizer::normalize($fromNumber);
        $customer = Customer::where('organization_id', $organizationId)
            ->where('phone', $normalized)
            ->first();

        $lead = $customer?->leads()->latest()->first();

        // Routing fallback: Assigned employee -> Available branch agent -> Available org agent
        $agent = null;
        if ($customer?->assigned_user_id) {
            $candidate = User::with('presenceStatus', 'extension')->find($customer->assigned_user_id);
            if ($candidate && $candidate->status === 'active') {
                $agent = $candidate;
            }
        }

        if (! $agent && $customer?->branch_id) {
            $agent = User::where('organization_id', $organizationId)
                ->where('branch_id', $customer->branch_id)
                ->whereHas('presenceStatus', fn ($q) => $q->where('status', 'online'))
                ->with('extension')
                ->first();
        }

        if (! $agent) {
            $agent = User::where('organization_id', $organizationId)
                ->whereHas('presenceStatus', fn ($q) => $q->where('status', 'online'))
                ->with('extension')
                ->first();
        }

        $branchId = $agent?->branch_id ?? $customer?->branch_id ?? $incomingDid->organization->branches()->value('id');

        $call = Call::create([
            'organization_id' => $organizationId,
            'branch_id' => $branchId,
            'user_id' => $agent?->id,
            'customer_id' => $customer?->id,
            'lead_id' => $lead?->id,
            'extension_id' => $agent?->extension?->id,
            'virtual_number_id' => $incomingDid->id,
            'provider_call_id' => $providerCallId,
            'direction' => 'inbound',
            'from_number' => $normalized ?: $fromNumber,
            'to_number' => $toDid,
            'status' => CallStatus::Ringing->value,
            'started_at' => now(),
            'is_simulated' => $isSimulated,
        ]);

        event(new CallIncoming($call->load(['customer', 'extension'])));

        return $call;
    }

    /**
     * Idempotent end-call handler with row locking to prevent race conditions
     * between Exotel webhooks and frontend end-call requests.
     */
    public function endCallIdempotently(User $actor, Call $call): Call
    {
        $locked = DB::transaction(function () use ($call) {
            return Call::where('id', $call->id)->lockForUpdate()->firstOrFail();
        });

        $current = CallStatus::from($locked->status);
        if ($current->isTerminal()) {
            return $locked->fresh(['customer', 'lead', 'extension', 'user', 'disposition', 'branch']);
        }

        $account = TelephonyAccount::where('organization_id', $locked->organization_id)->first();
        $provider = $this->telephony->resolve($account);

        if (! $locked->is_simulated && ! $provider->supportsMidCallControls()) {
            if ($account && method_exists($provider, 'fetchCallStatus') && method_exists($provider, 'mapPayloadToCallState')) {
                $remote = $provider->fetchCallStatus($account, $locked);
                if ($remote) {
                    $mapped = $provider->mapPayloadToCallState($remote);
                    $remoteStatus = $mapped['status'] ? CallStatus::tryFrom($mapped['status']) : null;
                    if ($remoteStatus && $remoteStatus->value !== $locked->status) {
                        return $this->applyProviderState($locked, $remoteStatus, [
                            'duration_seconds' => $mapped['duration_seconds'],
                            'failure_reason' => $mapped['failure_reason'],
                        ]);
                    }
                }
            }

            return $locked->fresh(['customer', 'lead', 'extension', 'user', 'disposition', 'branch']);
        }

        $next = $locked->answered_at ? CallStatus::Completed : CallStatus::Cancelled;

        return $this->transitionCall($actor, $locked, $next);
    }

    public function transitionCall(User $actor, Call $call, CallStatus $next, array $extra = []): Call
    {
        return DB::transaction(function () use ($actor, $call, $next, $extra) {
            $locked = Call::where('id', $call->id)->lockForUpdate()->firstOrFail();
            $current = CallStatus::from($locked->status);

            // Idempotent: never revert or fail on already-terminal calls
            if ($current->isTerminal()) {
                return $locked->fresh(['customer', 'lead', 'extension', 'user', 'disposition', 'branch']);
            }

            if (! $locked->is_simulated && in_array($next, [CallStatus::Completed, CallStatus::Connected], true)) {
                throw RuntimeException('Real provider call status is authoritative via provider webhooks.');
            }

            if (! $current->canTransitionTo($next)) {
                throw ValidationException::withMessages([
                    'status' => ["Invalid call state transition from {$current->value} to {$next->value}."],
                ]);
            }

            $account = TelephonyAccount::where('organization_id', $locked->organization_id)->first();
            $provider = $this->telephony->resolve($account);

            if ($account && $provider->supportsMidCallControls()) {
                match ($next) {
                    CallStatus::OnHold => $provider->holdCall($account, $locked),
                    CallStatus::Connected => $current === CallStatus::OnHold ? $provider->resumeCall($account, $locked) : true,
                    CallStatus::Completed, CallStatus::Cancelled => $provider->endCall($account, $locked),
                    default => true,
                };
            }

            $updates = ['status' => $next->value];

            if ($next === CallStatus::Connected && ! $locked->answered_at) {
                $updates['answered_at'] = now();
            }

            if ($next->isTerminal()) {
                $endedAt = now();
                $updates['ended_at'] = $endedAt;
                $updates['duration_seconds'] = $locked->answered_at
                    ? max(1, (int) $locked->answered_at->diffInSeconds($endedAt))
                    : 0;
                $updates['failure_reason'] = $extra['failure_reason'] ?? $locked->failure_reason;
            }

            $locked->update($updates);

            if ($next === CallStatus::Connected && $locked->user_id) {
                EmployeeStatus::updateOrCreate(
                    ['user_id' => $locked->user_id],
                    [
                        'organization_id' => $locked->organization_id,
                        'branch_id' => $locked->branch_id,
                        'status' => 'on_call',
                        'current_call_id' => $locked->id,
                    ]
                );
            }

            if ($next->isTerminal()) {
                if ($locked->user_id) {
                    EmployeeStatus::where('user_id', $locked->user_id)
                        ->where('status', '!=', 'offline')
                        ->update([
                            'status' => 'online',
                            'current_call_id' => null,
                        ]);
                }

                if ($next === CallStatus::Completed && $locked->duration_seconds > 0) {
                    $this->recordings->createMockRecordingForCall($locked);
                }
            }

            DB::afterCommit(function () use ($locked, $next, $actor) {
                $fresh = $locked->fresh(['customer', 'extension', 'user', 'disposition', 'branch']);
                match ($next) {
                    CallStatus::Connected => event(new CallConnected($fresh)),
                    CallStatus::Completed, CallStatus::Missed, CallStatus::Cancelled => event(new CallEnded($fresh)),
                    CallStatus::Failed => event(new CallFailed($fresh)),
                    default => null,
                };
                if ($next->isTerminal()) {
                    $restoredStatus = EmployeeStatus::where('user_id', $actor->id)->value('status') ?? 'online';
                    event(new EmployeeStatusUpdated($actor->organization_id, $actor->branch_id, $actor->id, $restoredStatus, null));
                    event(new DashboardMetricsUpdated($locked->organization_id, $locked->branch_id));
                }
            });

            return $locked->fresh(['customer', 'lead', 'extension', 'user', 'disposition', 'branch']);
        });
    }

    /**
     * Authoritative provider state transition (webhooks & Exotel API reconciliation).
     * Never allows terminal calls to revert to active states.
     */
    public function applyProviderState(Call $call, CallStatus $next, array $meta = []): Call
    {
        return DB::transaction(function () use ($call, $next, $meta) {
            $locked = Call::where('id', $call->id)->lockForUpdate()->firstOrFail();
            $current = CallStatus::from($locked->status);
            $wasTerminal = $current->isTerminal();

            if (! $current->canTransitionTo($next)) {
                return $locked->fresh(['customer', 'lead', 'extension', 'user', 'disposition']);
            }

            $updates = ['status' => $next->value];

            if ($next === CallStatus::Connected && ! $locked->answered_at) {
                $updates['answered_at'] = now();
            }

            if ($next->isTerminal()) {
                $endedAt = $locked->ended_at ?? now();
                $updates['ended_at'] = $endedAt;

                if (isset($meta['total_duration']) && is_numeric($meta['total_duration'])) {
                    $updates['total_duration_seconds'] = max($locked->total_duration_seconds, (int) $meta['total_duration']);
                }

                $isUnanswered = in_array($next, [
                    CallStatus::NoAnswer,
                    CallStatus::Busy,
                    CallStatus::Missed,
                    CallStatus::Failed,
                    CallStatus::Cancelled,
                ], true);

                if ($isUnanswered) {
                    // Never assign ringing/wait time as conversation duration on unanswered calls
                    $updates['duration_seconds'] = 0;
                } else {
                    $conversationDuration = array_key_exists('conversation_duration', $meta) && $meta['conversation_duration'] !== null
                        ? max(0, (int) $meta['conversation_duration'])
                        : (array_key_exists('duration_seconds', $meta) && $meta['duration_seconds'] !== null
                            ? max(0, (int) $meta['duration_seconds'])
                            : null);

                    if ($conversationDuration !== null && $conversationDuration > 0) {
                        $updates['duration_seconds'] = $conversationDuration;
                    } elseif ($locked->duration_seconds > 0) {
                        $updates['duration_seconds'] = $locked->duration_seconds;
                    } elseif ($next === CallStatus::Completed && $locked->answered_at) {
                        $updates['duration_seconds'] = max(0, (int) $locked->answered_at->diffInSeconds($endedAt));
                    } elseif ($conversationDuration !== null) {
                        $updates['duration_seconds'] = $conversationDuration;
                    }
                }

                if (! empty($meta['failure_reason'])) {
                    $updates['failure_reason'] = (string) $meta['failure_reason'];
                }
            }

            $locked->update($updates);

            if ($locked->user_id) {
                if (! $next->isTerminal()) {
                    EmployeeStatus::updateOrCreate(
                        ['user_id' => $locked->user_id],
                        [
                            'organization_id' => $locked->organization_id,
                            'branch_id' => $locked->branch_id,
                            'status' => 'on_call',
                            'current_call_id' => $locked->id,
                        ]
                    );
                } else {
                    // Restore availability without marking offline employees online
                    EmployeeStatus::where('user_id', $locked->user_id)
                        ->where('status', '!=', 'offline')
                        ->update([
                            'status' => 'online',
                            'current_call_id' => null,
                        ]);
                }
            }

            DB::afterCommit(function () use ($locked, $next, $wasTerminal, $meta) {
                $fresh = $locked->fresh(['customer', 'extension', 'user', 'disposition', 'branch']);

                // Prevent duplicate CallEnded/CallFailed events on already-terminal calls
                if (! $wasTerminal) {
                    match ($next) {
                        CallStatus::AgentRinging,
                        CallStatus::AgentAnswered,
                        CallStatus::CustomerRinging,
                        CallStatus::Ringing => event(new CallRinging($fresh)),
                        CallStatus::Connected => event(new CallConnected($fresh)),
                        CallStatus::Completed,
                        CallStatus::Missed,
                        CallStatus::Busy,
                        CallStatus::NoAnswer,
                        CallStatus::Cancelled => event(new CallEnded($fresh)),
                        CallStatus::Failed => event(new CallFailed($fresh)),
                        default => null,
                    };

                    if ($next->isTerminal() && $fresh->user_id) {
                        $restoredStatus = EmployeeStatus::where('user_id', $fresh->user_id)->value('status') ?? 'online';
                        event(new EmployeeStatusUpdated($fresh->organization_id, $fresh->branch_id, $fresh->user_id, $restoredStatus, null));
                        event(new DashboardMetricsUpdated($fresh->organization_id, $fresh->branch_id));
                    }
                }

                if (
                    $next === CallStatus::Completed
                    && ! $fresh->is_simulated
                    && empty($meta['skip_reconcile_dispatch'])
                    && $fresh->recording_status === 'pending'
                    && config('telephony.recording_enabled', false)
                ) {
                    \App\Jobs\ReconcileExotelCallJob::dispatch($fresh->id)->delay(now()->addSeconds(10));
                }
            });

            return $locked->fresh(['customer', 'lead', 'extension', 'user', 'disposition']);
        });
    }

    public function transferCall(User $actor, Call $call, string $targetExtensionNumber): Call
    {
        $targetExt = Extension::where('organization_id', $call->organization_id)
            ->where('extension_number', $targetExtensionNumber)
            ->where('status', 'active')
            ->with('user')
            ->firstOrFail();

        $account = TelephonyAccount::where('organization_id', $call->organization_id)->first();
        if ($account) {
            $this->telephony->resolve($account)->transferCall($account, $call, $targetExtensionNumber);
        }

        $call->update([
            'user_id' => $targetExt->user_id,
            'extension_id' => $targetExt->id,
            'branch_id' => $targetExt->user->branch_id ?? $call->branch_id,
        ]);

        $this->audit->log($actor, 'call.transferred', $call, ['target_extension' => $targetExtensionNumber]);
        event(new CallTransferred($call->fresh(['customer', 'extension', 'user'])));

        return $call->fresh(['customer', 'lead', 'extension', 'user', 'disposition']);
    }
}
