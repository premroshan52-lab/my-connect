<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\CallStatus;
use App\Events\CallConnected;
use App\Events\CallEnded;
use App\Events\CallFailed;
use App\Events\CallRinging;
use App\Http\Controllers\Controller;
use App\Models\Call;
use App\Models\CallRecording;
use App\Models\TelephonyAccount;
use App\Models\WebhookEvent;
use App\Services\Telephony\CallRoutingService;
use App\Services\Telephony\TelephonyManager;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class WebhookController extends Controller
{
    public function __construct(
        private readonly TelephonyManager $telephony,
        private readonly CallRoutingService $routing,
    ) {}

    public function exotel(Request $request): JsonResponse
    {
        return $this->handleProviderWebhook('exotel', $request);
    }

    public function plivo(Request $request): JsonResponse
    {
        return $this->handleProviderWebhook('plivo', $request);
    }

    private function handleProviderWebhook(string $providerKey, Request $request): JsonResponse
    {
        $account = TelephonyAccount::where('provider', $providerKey)->first();
        if (! $account) {
            return ApiResponse::error("No active {$providerKey} central account configured.", null, 404);
        }

        $provider = $this->telephony->resolveByKey($providerKey);
        if (! $provider->verifyWebhookSignature($account, $request)) {
            return ApiResponse::error('Invalid webhook signature', null, 403);
        }

        $externalCallId = (string) ($request->input('CallSid') ?? $request->input('CallUUID') ?? $request->input('call_id') ?? '');
        $eventType = strtolower((string) ($request->input('EventType') ?? $request->input('CallStatus') ?? $request->input('Status') ?? 'status'));
        $externalEventId = (string) ($request->input('EventId') ?? "{$externalCallId}:{$eventType}:" . ($request->input('Timestamp') ?? ''));

        if ($externalEventId === '' || $externalCallId === '') {
            return ApiResponse::error('Missing provider event identifiers', null, 422);
        }

        // Idempotent duplicate webhook detection
        $existing = WebhookEvent::where('provider', $providerKey)
            ->where('external_event_id', $externalEventId)
            ->first();

        if ($existing) {
            return ApiResponse::success(['duplicate' => true], 'Duplicate webhook ignored idempotently');
        }

        $sanitized = collect($request->except(['api_key', 'api_token', 'auth_token', 'secret']))->toArray();

        $webhookEvent = WebhookEvent::create([
            'provider' => $providerKey,
            'external_event_id' => $externalEventId,
            'event_type' => $eventType,
            'sanitized_payload' => $sanitized,
            'processing_status' => 'processing',
        ]);

        DB::transaction(function () use ($account, $providerKey, $externalCallId, $eventType, $request, $webhookEvent) {
            $call = Call::where('provider_call_id', $externalCallId)->first();

            if (! $call && str_contains($eventType, 'incoming')) {
                $call = $this->routing->routeIncomingCall(
                    $account->organization_id,
                    (string) $request->input('From', ''),
                    (string) $request->input('To', ''),
                    $externalCallId,
                    false
                );
            }

            if ($call) {
                $mappedStatus = match (true) {
                    str_contains($eventType, 'ring') => CallStatus::Ringing,
                    str_contains($eventType, 'answer'), str_contains($eventType, 'in-progress') => CallStatus::Connected,
                    str_contains($eventType, 'complet'), str_contains($eventType, 'hangup') => CallStatus::Completed,
                    str_contains($eventType, 'fail'), str_contains($eventType, 'busy') => CallStatus::Failed,
                    str_contains($eventType, 'no-answer'), str_contains($eventType, 'miss') => CallStatus::Missed,
                    default => null,
                };

                if ($mappedStatus) {
                    $current = CallStatus::from($call->status);
                    // Out-of-order event protection
                    if ($current->canTransitionTo($mappedStatus)) {
                        $updates = ['status' => $mappedStatus->value];
                        if ($mappedStatus === CallStatus::Connected && ! $call->answered_at) {
                            $updates['answered_at'] = now();
                        }
                        if ($mappedStatus->isTerminal()) {
                            $updates['ended_at'] = now();
                            $updates['duration_seconds'] = (int) $request->input(
                                'ConversationDuration',
                                $request->input('Duration', $request->input('DialCallDuration', 0))
                            );
                        }
                        $call->update($updates);

                        match ($mappedStatus) {
                            CallStatus::Ringing => event(new CallRinging($call)),
                            CallStatus::Connected => event(new CallConnected($call)),
                            CallStatus::Completed, CallStatus::Missed => event(new CallEnded($call)),
                            CallStatus::Failed => event(new CallFailed($call)),
                            default => null,
                        };
                    }
                }

                if ($recordingUrl = $request->input('RecordingUrl')) {
                    CallRecording::updateOrCreate(
                        ['call_id' => $call->id],
                        [
                            'organization_id' => $call->organization_id,
                            'branch_id' => $call->branch_id,
                            'provider_recording_id' => (string) $request->input('RecordingSid', $externalCallId),
                            'storage_disk' => config('telephony.recording_disk', 'local'),
                            'storage_key' => "recordings/provider-{$providerKey}-{$call->id}.mp3",
                            'duration_seconds' => (int) $request->input('RecordingDuration', $call->duration_seconds),
                            'status' => 'available',
                            'recorded_at' => now(),
                        ]
                    );
                    $call->update(['recording_status' => 'available']);
                }
            }

            $webhookEvent->update([
                'processing_status' => 'processed',
                'processed_at' => now(),
            ]);
        });

        return ApiResponse::success(['event_id' => $webhookEvent->id], 'Webhook processed');
    }
}
