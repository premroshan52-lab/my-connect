<?php

namespace App\Policies;

use App\Models\Branch;
use App\Models\User;

class BranchPolicy
{
    public function viewAny(User $actor): bool
    {
        return $actor->hasPermissionTo('branches.view');
    }

    public function view(User $actor, Branch $branch): bool
    {
        if ($actor->organization_id !== $branch->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        return $actor->branch_id === $branch->id;
    }

    public function create(User $actor): bool
    {
        return $actor->isSuperAdmin();
    }

    public function update(User $actor, Branch $branch): bool
    {
        return $actor->isSuperAdmin() && $actor->organization_id === $branch->organization_id;
    }

    public function delete(User $actor, Branch $branch): bool
    {
        return $actor->isSuperAdmin() && $actor->organization_id === $branch->organization_id;
    }
}
