<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $role = $this->primaryRole();
        $avatarPalette = [
            'super_admin' => '#6558E8',
            'branch_admin' => '#16B8A6',
            'team_leader' => '#F5B85B',
            'employee' => '#EF777D',
        ];

        $isEmployee = $role === 'employee';

        return [
            'id' => (string) $this->id,
            'organizationId' => (string) $this->organization_id,
            'organization' => $this->organization ? [
                'id' => (string) $this->organization->id,
                'name' => $this->organization->name,
                'currency' => $this->organization->currency ?? 'INR',
                'timezone' => $this->organization->timezone ?? 'Asia/Kolkata',
            ] : null,
            'branchId' => (string) $this->branch_id,
            'departmentId' => $this->department_id ? (string) $this->department_id : null,
            'teamId' => $this->teams->first()?->id ? (string) $this->teams->first()->id : null,
            'employeeCode' => $this->employee_code,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $role,
            'extension' => $this->extension?->extension_number ?? '000',
            'avatarColor' => $avatarPalette[$role] ?? '#6558E8',
            'title' => match ($role) {
                'super_admin' => 'Super Admin',
                'branch_admin' => 'Branch Admin',
                'team_leader' => 'Team Leader',
                default => 'Employee',
            },
            'status' => $this->presenceStatus?->status ?? 'online',
            'accountStatus' => $this->status,
            'lastLoginAt' => $this->last_login_at?->toIso8601String(),
            'permissions' => [
                'role' => $role,
                'canManageBranches' => $role === 'super_admin',
                'canManageTeams' => $this->hasPermissionTo('teams.manage'),
                'canManageEmployees' => $this->hasPermissionTo('employees.manage'),
                'canImportLeads' => $this->hasPermissionTo('leads.import'),
                'canAssignLeads' => $this->hasPermissionTo('leads.assign'),
                'canViewAllBranches' => $role === 'super_admin',
                'canAccessRecordings' => ! $isEmployee && $this->hasPermissionTo('recordings.view'),
                'canViewLiveOperations' => $this->hasPermissionTo('operations.view'),
                'canConfigureTelephony' => $role === 'super_admin' && $this->hasPermissionTo('telephony.configure'),
                'canManagePermissions' => $role === 'super_admin',
            ],
            'preferences' => $this->preference ? [
                'theme' => $this->preference->theme,
                'accent' => $this->preference->accent,
                'density' => $this->preference->density,
                'animationIntensity' => $this->preference->animation_intensity,
                'reducedMotion' => $this->preference->reduced_motion,
                'useSystemTheme' => $this->preference->use_system_theme,
                'sidebarExpanded' => $this->preference->sidebar_expanded,
                'timezone' => $this->preference->timezone,
            ] : null,
        ];
    }
}
