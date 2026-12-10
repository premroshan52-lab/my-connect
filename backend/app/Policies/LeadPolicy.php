<?php

namespace App\Policies;

use App\Models\Lead;
use App\Models\TeamMember;
use App\Models\User;

class LeadPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('leads.view');
    }

    public function view(User $actor, Lead $lead): bool
    {
        if ($actor->organization_id !== $lead->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if ($actor->isBranchAdmin()) {
            return $actor->branch_id === $lead->branch_id;
        }

        if ($actor->isTeamLeader()) {
            if ($actor->branch_id !== $lead->branch_id) {
                return false;
            }
            $teamIds = $actor->leadingTeams()->pluck('id');
            if ($lead->team_id && $teamIds->contains($lead->team_id)) {
                return true;
            }
            $memberIds = TeamMember::whereIn('team_id', $teamIds)->pluck('user_id')->push($actor->id);
            return $memberIds->contains($lead->assigned_user_id);
        }

        return $actor->branch_id === $lead->branch_id && $lead->assigned_user_id === $actor->id;
    }

    public function create(User $actor): bool
    {
        return $actor->hasPermissionTo('leads.manage');
    }

    public function update(User $actor, Lead $lead): bool
    {
        return $actor->hasPermissionTo('leads.manage') && $this->view($actor, $lead);
    }

    public function assign(User $actor, Lead $lead): bool
    {
        return $actor->hasPermissionTo('leads.assign') && $this->view($actor, $lead);
    }

    public function delete(User $actor, Lead $lead): bool
    {
        if (! $actor->hasPermissionTo('leads.manage')) {
            return false;
        }
        return $actor->isSuperAdmin() || ($actor->isBranchAdmin() && $actor->branch_id === $lead->branch_id);
    }
}
