<?php

namespace App\Services\Telephony\Providers;

use App\Contracts\TelephonyProviderInterface;
use App\Models\Call;
use App\Models\TelephonyAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Plivo Voice API integration (https://www.plivo.com/docs/voice/api/call).
 */
class PlivoTelephonyProvider implements TelephonyProviderInterface
{
    public function key(): string
    {
        return 'plivo';
    }

    public function supportsMidCallControls(): bool
    {
        return true;
    }

    public function isSimulated(): bool
    {
        return false;
    }

    public function initiateCall(TelephonyAccount $account, Call $call, string $fromDid, string $toNumber): array
    {
        $creds = $account->encrypted_credentials ?? [];
        $authId = $creds['auth_id'] ?? config('telephony.plivo.auth_id');
        $authToken = $creds['auth_token'] ?? config('telephony.plivo.auth_token');

        if (! $authId || ! $authToken) {
            throw new RuntimeException('Plivo credentials are not configured on the central telephony account.');
        }

        $endpoint = sprintf('https://api.plivo.com/v1/Account/%s/Call/', $authId);

        $response = Http::withBasicAuth($authId, $authToken)
            ->timeout(15)
            ->post($endpoint, [
                'from' => $fromDid,
                'to' => $toNumber,
                'answer_url' => route('webhooks.plivo'),
                'hangup_url' => route('webhooks.plivo'),
                'callback_url' => route('webhooks.plivo'),
                'callback_method' => 'POST',
            ]);

        if (! $response->successful()) {
            throw new RuntimeException('Plivo Call API failed: ' . $response->body());
        }

        return [
            'provider_call_id' => (string) data_get($response->json(), 'request_uuid', ''),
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
        $creds = $account->encrypted_credentials ?? [];
        $authId = $creds['auth_id'] ?? config('telephony.plivo.auth_id');
        $authToken = $creds['auth_token'] ?? config('telephony.plivo.auth_token');

        if (! $authId || ! $authToken || ! $call->provider_call_id) {
            return false;
        }

        $endpoint = sprintf('https://api.plivo.com/v1/Account/%s/Call/%s/', $authId, $call->provider_call_id);
        $response = Http::withBasicAuth($authId, $authToken)->timeout(10)->delete($endpoint);

        return $response->successful();
    }

    public function verifyWebhookSignature(TelephonyAccount $account, Request $request): bool
    {
        $creds = $account->encrypted_credentials ?? [];
        $authToken = $creds['auth_token'] ?? config('telephony.plivo.auth_token');
        $signature = $request->header('X-Plivo-Signature-V3');
        $nonce = $request->header('X-Plivo-Signature-V3-Nonce');

        if (! $authToken || ! $signature || ! $nonce) {
            return false;
        }

        $baseUrl = $request->fullUrl() . $nonce;
        $expected = base64_encode(hash_hmac('sha256', $baseUrl, $authToken, true));

        return hash_equals($expected, $signature);
    }
}
