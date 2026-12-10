<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function roles(Request $request): JsonResponse
    {
        abort_if(! $request->user()->isSuperAdmin(), 403, 'Only Super Admin can inspect role matrix.');

        $roles = Role::with('permissions')->get()->map(fn (Role $r) => [
            'id' => $r->id,
            'name' => $r->name,
            'permissions' => $r->permissions->pluck('name')->values(),
        ]);

        return ApiResponse::success($roles);
    }

    public function permissions(Request $request): JsonResponse
    {
        abort_if(! $request->user()->isSuperAdmin(), 403, 'Only Super Admin can inspect permissions.');

        return ApiResponse::success(Permission::orderBy('name')->pluck('name'));
    }

    public function syncRolePermissions(Request $request, string $roleName): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->isSuperAdmin(), 403, 'Only Super Admin can modify role permissions.');

        $role = Role::findByName($roleName, 'web');
        $validated = $request->validate([
            'permissions' => ['required', 'array'],
            'permissions.*' => ['string', 'exists:permissions,name'],
        ]);

        $perms = collect($validated['permissions']);

        // Hard security invariants
        if ($role->name === UserRole::Employee->value) {
            $perms = $perms->reject(fn ($p) => in_array($p, ['recordings.view', 'recordings.download', 'telephony.configure', 'permissions.manage'], true));
        }
        if ($role->name !== UserRole::SuperAdmin->value) {
            $perms = $perms->reject(fn ($p) => in_array($p, ['telephony.configure', 'permissions.manage', 'branches.manage'], true));
        }

        $role->syncPermissions($perms->values()->all());
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->audit->log($actor, 'permissions.synced', null, [
            'role' => $role->name,
            'permissions' => $perms->values()->all(),
        ], $request);

        return ApiResponse::success([
            'role' => $role->name,
            'permissions' => $role->permissions()->pluck('name'),
        ], 'Role permissions updated');
    }
}
