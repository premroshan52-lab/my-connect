<?php

namespace App\Contracts;

use App\Models\Call;
use App\Models\TelephonyAccount;
use Illuminate\Http\Request;

interface TelephonyProviderInterface
{
    public function key(): string;

    public function supportsMidCallControls(): bool;

    public function isSimulated(): bool;

    /**
     * Initiate an outbound call through the configured telephony provider.
     *
     * @return array{provider_call_id: string, status: string, is_simulated: bool}
     */
    public function initiateCall(TelephonyAccount $account, Call $call, string $fromDid, string $toNumber): array;

    public function holdCall(TelephonyAccount $account, Call $call): bool;

    public function resumeCall(TelephonyAccount $account, Call $call): bool;

    public function transferCall(TelephonyAccount $account, Call $call, string $targetExtension): bool;

    public function endCall(TelephonyAccount $account, Call $call): bool;

    public function verifyWebhookSignature(TelephonyAccount $account, Request $request): bool;
}
