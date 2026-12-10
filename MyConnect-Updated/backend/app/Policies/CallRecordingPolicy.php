<?php

namespace App\Policies;

use App\Models\CallRecording;
use App\Models\User;

class CallRecordingPolicy
{
    public function viewAny(User $actor): bool
    {
        if ($actor->isEmployee()) {
            return false;
        }

        return $actor->hasPermissionTo('recordings.view');
    }

    public function view(User $actor, CallRecording $recording): bool
    {
        // Employees MUST NEVER access call recordings
        if ($actor->isEmployee() || ! $actor->hasPermissionTo('recordings.view')) {
            return false;
        }

        if ($actor->organization_id !== $recording->organization_id) {
            return false;
        }

        if ($actor->isSuperAdmin()) {
            return true;
        }

        return $actor->branch_id === $recording->branch_id;
    }

    public function download(User $actor, CallRecording $recording): bool
    {
        if ($actor->isEmployee() || ! $actor->hasPermissionTo('recordings.download')) {
            return false;
        }

        return $this->view($actor, $recording);
    }
}
