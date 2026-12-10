<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\User;

class UserPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('employees.view');
    }

    public function view(User $actor, User $target): bool
    {
        if ($actor->organization_id !== $target->organization_id) {
            return false;
        }

        if ($actor->id === $target->id) {
            return true;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        if ($actor->isBranchAdmin() || $actor->isTeamLeader()) {
            return $actor->branch_id === $target->branch_id;
        }

        return false;
    }

    public function create(User $actor): bool
    {
        return $actor->hasPermissionTo('employees.manage');
    }

    public function update(User $actor, User $target): bool
    {
        if ($actor->organization_id !== $target->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        // Branch Admin can manage non-super-admin users in their own branch only
        if ($actor->isBranchAdmin()) {
            return $actor->branch_id === $target->branch_id
                && ! $target->hasRole(UserRole::SuperAdmin->value);
        }

        return false;
    }

    public function delete(User $actor, User $target): bool
    {
        if ($actor->id === $target->id) {
            return false;
        }

        return $this->update($actor, $target);
    }
}
