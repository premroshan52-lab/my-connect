<?php

namespace App\Services\Telephony\Providers;

use App\Contracts\TelephonyProviderInterface;
use App\Models\Call;
use App\Models\TelephonyAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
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

        $response = Http::withBasicAuth($apiKey, $apiToken)
            ->asForm()
            ->timeout(15)
            ->post($endpoint, [
                'From' => $call->user?->phone ?? $fromDid,
                'To' => $toNumber,
                'CallerId' => $fromDid,
                'Record' => config('telephony.recording_enabled', false) ? 'true' : 'false',
                'StatusCallback' => $statusCallback,
                'CustomField' => (string) $call->id,
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Exotel Connect API failed: ' . $response->body());
        }

        $sidReturned = (string) data_get($response->json(), 'Call.Sid', '');

        return [
            'provider_call_id' => $sidReturned,
            'status' => 'connecting',
            'is_simulated' => false,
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
