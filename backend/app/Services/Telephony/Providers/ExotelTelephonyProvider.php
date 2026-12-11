<?php

namespace App\Services\Telephony\Providers;

use App\Contracts\TelephonyProviderInterface;
use App\Models\Call;
use App\Models\TelephonyAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Exotel REST API integration (https://developer.exotel.com/api).
 * Uses Exotel Calls/connect.json endpoint for agent-to-customer bridge calls.
 */
class ExotelTelephonyProvider implements TelephonyProviderInterface
{
    public function key(): string
    {
        return 'exotel';
    }

    public function supportsMidCallControls(): bool
    {
        // Exotel Connect calls are controlled via Passthru applets and webhook callbacks
        return false;
    }

    public function isSimulated(): bool
    {
        return false;
    }

    public function initiateCall(TelephonyAccount $account, Call $call, string $fromDid, string $toNumber): array
    {
        $creds = $account->encrypted_credentials ?? [];
        $sid = $creds['account_sid'] ?? config('telephony.exotel.account_sid');
        $apiKey = $creds['api_key'] ?? config('telephony.exotel.api_key');
        $apiToken = $creds['api_token'] ?? config('telephony.exotel.api_token');
        $subdomain = $creds['subdomain'] ?? config('telephony.exotel.subdomain', 'api.exotel.com');

        if (! $sid || ! $apiKey || ! $apiToken) {
            throw new RuntimeException('Exotel credentials are not configured on the central telephony account.');
        }

        $endpoint = sprintf('https://%s/v1/Accounts/%s/Calls/connect.json', $subdomain, $sid);

        $baseWebhookUrl = rtrim((string) (config('telephony.webhook_base_url') ?: config('app.url')), '/');
        $webhookSecret = $creds['webhook_secret'] ?? config('telephony.exotel.webhook_secret');
        $statusCallback = $baseWebhookUrl . '/api/webhooks/exotel' . ($webhookSecret ? '?token=' . urlencode((string) $webhookSecret) : '');

        $recordingEligible = config('telephony.recording_enabled', false)
            && (bool) $call->recording_consent_acknowledged
            && $call->recording_status !== 'unavailable';

        $response = Http::withBasicAuth($apiKey, $apiToken)
            ->asForm()
            ->timeout(15)
            ->post($endpoint, [
                'From' => $call->user?->phone ?? $fromDid,
                'To' => $toNumber,
                'CallerId' => $fromDid,
                'Record' => $recordingEligible ? 'true' : 'false',
                'StatusCallback' => $statusCallback,
                'StatusCallbackEvents[0]' => 'terminal',
                'StatusCallbackContentType' => 'application/json',
                'CustomField' => (string) $call->id,
            ]);

        Log::info('exotel.call.initiated', [
            'call_id' => $call->id,
            'organization_id' => $call->organization_id,
            'recording_eligible' => $recordingEligible,
            'recording_requested' => $recordingEligible,
            'http_status' => $response->status(),
            'has_call_sid' => ! empty(data_get($response->json(), 'Call.Sid')),
        ]);

        if (! $response->successful()) {
            throw new RuntimeException('Exotel Connect API failed: ' . $response->body());
        }

        $sidReturned = (string) data_get($response->json(), 'Call.Sid', '');

        return [
            'provider_call_id' => $sidReturned,
            'status' => 'agent_ringing',
            'is_simulated' => false,
        ];
    }

    /**
     * Poll Exotel v1 Calls/{CallSid}.json for authoritative status reconciliation
     * when intermediate or terminal webhooks are delayed.
     */
    public function fetchCallStatus(TelephonyAccount $account, Call $call): ?array
    {
        if (! $call->provider_call_id) {
            return null;
        }

        $creds = $account->encrypted_credentials ?? [];
        $sid = $creds['account_sid'] ?? config('telephony.exotel.account_sid');
        $apiKey = $creds['api_key'] ?? config('telephony.exotel.api_key');
        $apiToken = $creds['api_token'] ?? config('telephony.exotel.api_token');
        $subdomain = $creds['subdomain'] ?? config('telephony.exotel.subdomain', 'api.exotel.com');

        if (! $sid || ! $apiKey || ! $apiToken) {
            return null;
        }

        $endpoint = sprintf('https://%s/v1/Accounts/%s/Calls/%s.json', $subdomain, $sid, $call->provider_call_id);
        $response = Http::withBasicAuth($apiKey, $apiToken)->timeout(8)->get($endpoint);

        if (! $response->successful()) {
            return null;
        }

        $callData = data_get($response->json(), 'Call');

        return is_array($callData) ? $callData : null;
    }

    /**
     * Map Exotel v1 Call / StatusCallback payload into normalized internal CallStatus.
     * Distinguishes agent leg (Legs[0]) from customer leg (Legs[1]) when Legs data is present.
     */
    public function mapPayloadToCallState(array $payload): array
    {
        $rawStatus = strtolower((string) ($payload['Status'] ?? $payload['CallStatus'] ?? $payload['EventType'] ?? ''));
        $legs = $payload['Legs'] ?? [];
        $agentLegStatus = strtolower((string) data_get($legs, '0.Status', ''));
        $customerLegStatus = strtolower((string) data_get($legs, '1.Status', ''));

        $mapped = match ($rawStatus) {
            'queued' => 'agent_ringing',
            'ringing' => $agentLegStatus === 'in-progress' ? 'customer_ringing' : 'agent_ringing',
            'in-progress' => match (true) {
                $customerLegStatus === 'in-progress' => 'connected',
                $customerLegStatus === 'ringing' => 'customer_ringing',
                $agentLegStatus === 'in-progress' && $customerLegStatus === '' => 'agent_answered',
                empty($legs) => 'connected',
                default => 'agent_answered',
            },
            'completed' => 'completed',
            'busy' => 'busy',
            'no-answer' => 'no_answer',
            'canceled', 'cancelled' => 'cancelled',
            'failed' => 'failed',
            default => null,
        };

        $conversationDuration = null;
        if (isset($payload['ConversationDuration']) && is_numeric($payload['ConversationDuration'])) {
            $conversationDuration = max(0, (int) $payload['ConversationDuration']);
        }

        $totalDuration = null;
        if (isset($payload['DialCallDuration']) && is_numeric($payload['DialCallDuration'])) {
            $totalDuration = max(0, (int) $payload['DialCallDuration']);
        } elseif (isset($payload['Duration']) && is_numeric($payload['Duration'])) {
            $totalDuration = max(0, (int) $payload['Duration']);
        }

        $isUnanswered = in_array($mapped, ['busy', 'no_answer', 'failed', 'cancelled'], true);

        return [
            'status' => $mapped,
            'conversation_duration' => $isUnanswered ? 0 : $conversationDuration,
            'total_duration' => $totalDuration,
            'duration_seconds' => $isUnanswered ? 0 : $conversationDuration,
            'failure_reason' => $isUnanswered
                ? ucfirst(str_replace('_', ' ', $mapped))
                : null,
            'recording_url' => ! empty($payload['RecordingUrl']) ? (string) $payload['RecordingUrl'] : null,
            'recording_sid' => ! empty($payload['RecordingSid']) ? (string) $payload['RecordingSid'] : null,
        ];
    }

    public function holdCall(TelephonyAccount $account, Call $call): bool
    {
        return false;
    }

    public function resumeCall(TelephonyAccount $account, Call $call): bool
    {
        return false;
    }

    public function transferCall(TelephonyAccount $account, Call $call, string $targetExtension): bool
    {
        return false;
    }

    public function endCall(TelephonyAccount $account, Call $call): bool
    {
        return false;
    }

    public function verifyWebhookSignature(TelephonyAccount $account, Request $request): bool
    {
        $creds = $account->encrypted_credentials ?? [];
        $secret = $creds['webhook_secret'] ?? config('telephony.exotel.webhook_secret');

        if (! $secret) {
            return false;
        }

        $signature = $request->header('X-Exotel-Signature');
        if ($signature) {
            $expected = base64_encode(hash_hmac('sha256', $request->getContent(), $secret, true));
            return hash_equals($expected, $signature);
        }

        $token = (string) ($request->header('X-Webhook-Secret') ?: $request->query('token', ''));

        return $token !== '' && hash_equals((string) $secret, $token);
    }
}
