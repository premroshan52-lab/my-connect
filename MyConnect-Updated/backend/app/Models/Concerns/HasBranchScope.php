<?php

namespace App\Models\Concerns;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;

trait HasBranchScope
{
    public function scopeForActor(Builder $query, User $actor): Builder
    {
        $query->where($query->getModel()->getTable() . '.organization_id', $actor->organization_id);

        if ($actor->hasRole(UserRole::SuperAdmin->value)) {
            return $query;
        }

        if ($actor->hasRole(UserRole::BranchAdmin->value)) {
            return $query->where($query->getModel()->getTable() . '.branch_id', $actor->branch_id);
        }

        if ($actor->hasRole(UserRole::TeamLeader->value)) {
            $table = $query->getModel()->getTable();
            $query->where($table . '.branch_id', $actor->branch_id);

            $teamIds = $actor->leadingTeams()->pluck('id')
                ->merge($actor->teams()->pluck('teams.id'))
                ->unique()
                ->values();

            $memberIds = \App\Models\TeamMember::whereIn('team_id', $teamIds)->pluck('user_id')->push($actor->id)->unique();

            if (\Illuminate\Support\Facades\Schema::hasColumn($table, 'team_id')) {
                return $query->where(function (Builder $q) use ($table, $teamIds, $memberIds) {
                    $q->whereIn($table . '.team_id', $teamIds)
                        ->orWhereIn($table . '.assigned_user_id', $memberIds);
                });
            }

            if (\Illuminate\Support\Facades\Schema::hasColumn($table, 'assigned_user_id')) {
                return $query->whereIn($table . '.assigned_user_id', $memberIds);
            }

            if (\Illuminate\Support\Facades\Schema::hasColumn($table, 'user_id')) {
                return $query->whereIn($table . '.user_id', $memberIds);
            }

            return $query;
        }

        // Employee: personal & assigned scope within assigned branch
        $table = $query->getModel()->getTable();
        $query->where($table . '.branch_id', $actor->branch_id);

        if (in_array($table, ['leads', 'customers', 'follow_ups'], true)) {
            return $query->where($table . '.assigned_user_id', $actor->id);
        }

        if ($table === 'calls') {
            return $query->where($table . '.user_id', $actor->id);
        }

        return $query;
    }
}
