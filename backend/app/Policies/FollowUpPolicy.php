<?php

namespace App\Policies;

use App\Models\FollowUp;
use App\Models\TeamMember;
use App\Models\User;

class FollowUpPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('followups.view');
    }

    public function view(User $actor, FollowUp $followUp): bool
    {
        if ($actor->organization_id !== $followUp->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if ($actor->isBranchAdmin()) {
            return $actor->branch_id === $followUp->branch_id;
        }

        if ($actor->isTeamLeader()) {
            if ($actor->branch_id !== $followUp->branch_id) {
                return false;
            }
            $teamIds = $actor->leadingTeams()->pluck('id');
            $memberIds = TeamMember::whereIn('team_id', $teamIds)->pluck('user_id')->push($actor->id);
            return $memberIds->contains($followUp->assigned_user_id);
        }

        return $actor->branch_id === $followUp->branch_id && $followUp->assigned_user_id === $actor->id;
    }

    public function manage(User $actor, FollowUp $followUp): bool
    {
        return $actor->hasPermissionTo('followups.manage') && $this->view($actor, $followUp);
    }
}
