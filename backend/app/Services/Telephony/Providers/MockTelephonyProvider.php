<?php

namespace App\Services\Telephony\Providers;

use App\Contracts\TelephonyProviderInterface;
use App\Models\Call;
use App\Models\TelephonyAccount;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MockTelephonyProvider implements TelephonyProviderInterface
{
    public function key(): string
    {
        return 'mock';
    }

    public function supportsMidCallControls(): bool
    {
        return true;
    }

    public function isSimulated(): bool
    {
        return true;
    }

    public function initiateCall(TelephonyAccount $account, Call $call, string $fromDid, string $toNumber): array
    {
        return [
            'provider_call_id' => 'MOCK-' . strtoupper(Str::random(10)),
            'status' => 'ringing',
            'is_simulated' => true,
        ];
    }

    public function holdCall(TelephonyAccount $account, Call $call): bool
    {
        return true;
    }

    public function resumeCall(TelephonyAccount $account, Call $call): bool
    {
        return true;
    }

    public function transferCall(TelephonyAccount $account, Call $call, string $targetExtension): bool
    {
        return true;
    }

    public function endCall(TelephonyAccount $account, Call $call): bool
    {
        return true;
    }

    public function verifyWebhookSignature(TelephonyAccount $account, Request $request): bool
    {
        return true;
    }
}
