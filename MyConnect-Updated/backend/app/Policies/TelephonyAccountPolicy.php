<?php

namespace App\Policies;

use App\Models\TelephonyAccount;
use App\Models\User;

class TelephonyAccountPolicy
{
    public function view(User $actor, TelephonyAccount $account): bool
    {
        return $actor->organization_id === $account->organization_id;
    }

    public function configure(User $actor, ?TelephonyAccount $account = null): bool
    {
        if (! $actor->isSuperAdmin() || ! $actor->hasPermissionTo('telephony.configure')) {
            return false;
        }

        return $account === null || $actor->organization_id === $account->organization_id;
    }
}
