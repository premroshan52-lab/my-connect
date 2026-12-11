<?php

namespace App\Jobs;

use App\Enums\CallStatus;
use App\Models\Call;
use App\Models\TelephonyAccount;
use App\Services\Telephony\CallRecordingService;
use App\Services\Telephony\CallRoutingService;
use App\Services\Telephony\TelephonyManager;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class ReconcileExotelCallJob implements ShouldBeUnique, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 5;

    public int $timeout = 30;

    public int $uniqueFor = 15;

    public function __construct(public readonly int $callId) {}

    public function uniqueId(): string
    {
        return "reconcile-exotel-call-{$this->callId}";
    }

    /** @return array<int, int> */
    public function backoff(): array
    {
        return [15, 30, 60, 120];
    }

    public function handle(
        TelephonyManager $telephony,
        CallRoutingService $routing,
        CallRecordingService $recordings,
    ): void {
        $call = Call::find($this->callId);
        if (! $call || $call->is_simulated || ! $call->provider_call_id) {
            return;
        }

        $account = TelephonyAccount::where('organization_id', $call->organization_id)->first();
        if (! $account || $account->provider !== 'exotel') {
            return;
        }

        $provider = $telephony->resolve($account);
        if (! method_exists($provider, 'fetchCallStatus') || ! method_exists($provider, 'mapPayloadToCallState')) {
            return;
        }

        $remote = $provider->fetchCallStatus($account, $call);
        if (! $remote) {
            if ($this->attempts() < $this->tries) {
                $this->release($this->backoff()[$this->attempts() - 1] ?? 30);
            }
            return;
        }

        $mapped = $provider->mapPayloadToCallState($remote);
        $nextStatus = $mapped['status'] ? CallStatus::tryFrom($mapped['status']) : null;

        if ($nextStatus) {
            $call = $routing->applyProviderState($call, $nextStatus, [
                'conversation_duration' => $mapped['conversation_duration'],
                'total_duration' => $mapped['total_duration'],
                'failure_reason' => $mapped['failure_reason'],
                'skip_reconcile_dispatch' => true,
            ]);
        }

        $recordingEligible = config('telephony.recording_enabled', false)
            && (bool) $call->recording_consent_acknowledged
            && $call->recording_status !== 'unavailable';

        Log::info('exotel.call.reconciled', [
            'call_id' => $call->id,
            'status' => $call->status,
            'recording_eligible' => $recordingEligible,
            'has_recording_url' => ! empty($mapped['recording_url']),
        ]);

        if (! empty($mapped['recording_url']) && $recordingEligible) {
            $recordings->queueProviderRecording(
                $call,
                'exotel',
                $mapped['recording_url'],
                $mapped['recording_sid'] ?? null,
                (int) ($mapped['conversation_duration'] ?? $call->duration_seconds),
                $call->recording_consent_reference
            );
            return;
        }

        $currentStatus = CallStatus::from($call->status);
        if (! $currentStatus->isTerminal() || ($recordingEligible && $call->recording_status === 'pending')) {
            if ($this->attempts() < $this->tries) {
                $this->release($this->backoff()[$this->attempts() - 1] ?? 60);
                return;
            }
            if ($recordingEligible && $call->recording_status === 'pending') {
                $call->update(['recording_status' => 'unavailable']);
            }
        }
    }
}
