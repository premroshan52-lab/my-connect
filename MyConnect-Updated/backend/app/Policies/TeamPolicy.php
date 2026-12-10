<?php

namespace App\Policies;

use App\Models\Team;
use App\Models\User;

class TeamPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('teams.view');
    }

    public function view(User $actor, Team $team): bool
    {
        if ($actor->organization_id !== $team->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if ($actor->isBranchAdmin()) {
            return $actor->branch_id === $team->branch_id;
        }

        if ($actor->isTeamLeader()) {
            return $actor->branch_id === $team->branch_id && $team->leader_id === $actor->id;
        }

        return $team->members()->where('users.id', $actor->id)->exists();
    }

    public function create(User $actor): bool
    {
        return $actor->hasPermissionTo('teams.manage');
    }

    public function update(User $actor, Team $team): bool
    {
        if ($actor->organization_id !== $team->organization_id || ! $actor->hasPermissionTo('teams.manage')) {
            return false;
        }

        return $actor->isSuperAdmin() || $actor->branch_id === $team->branch_id;
    }

    public function delete(User $actor, Team $team): bool
    {
        return $this->update($actor, $team);
    }
}
