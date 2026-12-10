<?php

namespace App\Policies;

use App\Models\Customer;
use App\Models\TeamMember;
use App\Models\User;

class CustomerPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('customers.view');
    }

    public function view(User $actor, Customer $customer): bool
    {
        if ($actor->organization_id !== $customer->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if ($actor->isBranchAdmin()) {
            return $actor->branch_id === $customer->branch_id;
        }

        if ($actor->isTeamLeader()) {
            if ($actor->branch_id !== $customer->branch_id) {
                return false;
            }
            $teamIds = $actor->leadingTeams()->pluck('id');
            $memberIds = TeamMember::whereIn('team_id', $teamIds)->pluck('user_id')->push($actor->id);
            return $memberIds->contains($customer->assigned_user_id);
        }

        return $actor->branch_id === $customer->branch_id && $customer->assigned_user_id === $actor->id;
    }

    public function create(User $actor): bool
    {
        return $actor->hasPermissionTo('customers.manage');
    }

    public function update(User $actor, Customer $customer): bool
    {
        return $actor->hasPermissionTo('customers.manage') && $this->view($actor, $customer);
    }

    public function delete(User $actor, Customer $customer): bool
    {
        if (! $actor->hasPermissionTo('customers.manage')) {
            return false;
        }
        return $actor->isSuperAdmin() || ($actor->isBranchAdmin() && $actor->branch_id === $customer->branch_id);
    }
}
