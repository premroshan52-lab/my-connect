<?php

namespace App\Services\Telephony;

use App\Contracts\TelephonyProviderInterface;
use App\Models\TelephonyAccount;
use App\Services\Telephony\Providers\ExotelTelephonyProvider;
use App\Services\Telephony\Providers\MockTelephonyProvider;
use App\Services\Telephony\Providers\PlivoTelephonyProvider;

class TelephonyManager
{
    public function __construct(
        private readonly MockTelephonyProvider $mock,
        private readonly ExotelTelephonyProvider $exotel,
        private readonly PlivoTelephonyProvider $plivo,
    ) {}

    public function resolve(?TelephonyAccount $account = null): TelephonyProviderInterface
    {
        $provider = $account?->provider ?? config('telephony.default', 'mock');

        return match ($provider) {
            'exotel' => $this->exotel,
            'plivo' => $this->plivo,
            default => $this->mock,
        };
    }

    public function resolveByKey(string $provider): TelephonyProviderInterface
    {
        return match ($provider) {
            'exotel' => $this->exotel,
            'plivo' => $this->plivo,
            default => $this->mock,
        };
    }
}
