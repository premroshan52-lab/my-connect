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
use App\Services\Telephony\CallRecordingService;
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
        private readonly CallRecordingService $recordings,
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

        $sanitized = collect($request->except(['api_key', 'api_token', 'auth_token', 'secret', 'token', 'RecordingUrl']))->toArray();

        $webhookEvent = WebhookEvent::create([
            'provider' => $providerKey,
            'external_event_id' => $externalEventId,
            'event_type' => $eventType,
            'sanitized_payload' => $sanitized,
            'processing_status' => 'processing',
        ]);

        $call = Call::where('provider_call_id', $externalCallId)->first();

        if (! $call) {
            $webhookEvent->update([
                'processing_status' => 'ignored_unknown_call',
                'processed_at' => now(),
            ]);

            return ApiResponse::error('Unknown provider call reference', null, 404);
        }

        DB::transaction(function () use ($provider, $providerKey, $eventType, $request, $webhookEvent, $call) {
            if ($providerKey === 'exotel' && method_exists($provider, 'mapPayloadToCallState')) {
                $mapped = $provider->mapPayloadToCallState($request->all());
                $mappedStatus = $mapped['status'] ? CallStatus::tryFrom($mapped['status']) : null;
                $meta = [
                    'conversation_duration' => $mapped['conversation_duration'],
                    'total_duration' => $mapped['total_duration'],
                    'failure_reason' => $mapped['failure_reason'],
                ];
            } else {
                $mappedStatus = match (true) {
                    str_contains($eventType, 'ring') => CallStatus::Ringing,
                    str_contains($eventType, 'answer'), str_contains($eventType, 'in-progress') => CallStatus::Connected,
                    str_contains($eventType, 'complet'), str_contains($eventType, 'hangup') => CallStatus::Completed,
                    str_contains($eventType, 'busy') => CallStatus::Busy,
                    str_contains($eventType, 'no-answer'), str_contains($eventType, 'miss') => CallStatus::NoAnswer,
                    str_contains($eventType, 'cancel') => CallStatus::Cancelled,
                    str_contains($eventType, 'fail') => CallStatus::Failed,
                    default => null,
                };
                $meta = [
                    'conversation_duration' => (int) $request->input(
                        'ConversationDuration',
                        $request->input('Duration', $request->input('DialCallDuration', 0))
                    ),
                ];
            }

            if ($mappedStatus) {
                $call = $this->routing->applyProviderState($call, $mappedStatus, $meta);
            }

            if ($recordingUrl = $request->input('RecordingUrl')) {
                $recordingEligible = config('telephony.recording_enabled', false)
                    && (bool) $call->recording_consent_acknowledged
                    && $call->recording_status !== 'unavailable';

                if ($recordingEligible) {
                    $queued = $this->recordings->queueProviderRecording(
                        $call,
                        $providerKey,
                        (string) $recordingUrl,
                        $request->input('RecordingSid') ? (string) $request->input('RecordingSid') : null,
                        (int) $request->input('RecordingDuration', $meta['conversation_duration'] ?? 0),
                        $call->recording_consent_reference
                    );
                    if (! $queued) {
                        $call->update(['recording_status' => 'failed']);
                    }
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
