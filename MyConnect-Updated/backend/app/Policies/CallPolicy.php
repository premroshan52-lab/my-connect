<?php

namespace App\Policies;

use App\Models\Call;
use App\Models\TeamMember;
use App\Models\User;

class CallPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('calls.view');
    }

    public function view(User $actor, Call $call): bool
    {
        if ($actor->organization_id !== $call->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if ($actor->isBranchAdmin()) {
            return $actor->branch_id === $call->branch_id;
        }

        if ($actor->isTeamLeader()) {
            if ($actor->branch_id !== $call->branch_id) {
                return false;
            }
            $teamIds = $actor->leadingTeams()->pluck('id');
            $memberIds = TeamMember::whereIn('team_id', $teamIds)->pluck('user_id')->push($actor->id);
            return $memberIds->contains($call->user_id);
        }

        return $actor->branch_id === $call->branch_id && $call->user_id === $actor->id;
    }

    public function initiate(User $actor): bool
    {
        return $actor->hasPermissionTo('calls.initiate');
    }

    public function operate(User $actor, Call $call): bool
    {
        if ($actor->organization_id !== $call->organization_id) {
            return false;
        }

        return $actor->isSuperAdmin()
            || ($actor->isBranchAdmin() && $actor->branch_id === $call->branch_id)
            || $call->user_id === $actor->id;
    }
}
