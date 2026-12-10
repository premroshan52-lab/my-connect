<?php

namespace App\Services\Audit;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;

class AuditService
{
    public function log(
        ?User $actor,
        string $action,
        ?Model $auditable = null,
        array $metadata = [],
        ?Request $request = null,
        ?int $organizationId = null,
        ?int $branchId = null,
    ): void {
        $orgId = $organizationId ?? $actor?->organization_id;
        if (! $orgId) {
            return;
        }

        AuditLog::create([
            'organization_id' => $orgId,
            'branch_id' => $branchId ?? $actor?->branch_id,
            'user_id' => $actor?->id,
            'action' => $action,
            'auditable_type' => $auditable ? $auditable::class : null,
            'auditable_id' => $auditable?->getKey(),
            'metadata' => $metadata,
            'ip_address' => $request?->ip(),
            'user_agent' => $request?->userAgent(),
            'created_at' => now(),
        ]);
    }
}
