<?php

use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('user.{userId}', function (User $user, int $userId): bool {
    return $user->id === $userId;
});

Broadcast::channel('branch.{branchId}', function (User $user, int $branchId): bool {
    if ($user->isSuperAdmin()) {
        return $user->branches?->contains('id', $branchId)
            ?? $user->organization->branches()->where('id', $branchId)->exists();
    }

    return $user->branch_id === $branchId;
});

Broadcast::channel('team.{teamId}', function (User $user, int $teamId): bool {
    $team = Team::find($teamId);
    if (! $team || $team->organization_id !== $user->organization_id) {
        return false;
    }

    if ($user->isSuperAdmin() || ($user->isBranchAdmin() && $user->branch_id === $team->branch_id)) {
        return true;
    }

    return $team->leader_id === $user->id || $team->members()->where('users.id', $user->id)->exists();
});

Broadcast::channel('organization.{organizationId}', function (User $user, int $organizationId): bool {
    return $user->organization_id === $organizationId && $user->isSuperAdmin();
});
