<?php

namespace App\Services\Organization;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\Department;
use App\Models\EmployeeStatus;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Models\UserPreference;
use App\Notifications\SystemAlertNotification;
use App\Services\Audit\AuditService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class EmployeeOnboardingService
{
    public function __construct(
        private readonly ExtensionGeneratorService $extensions,
        private readonly AuditService $audit,
    ) {}

    public function createEmployee(User $actor, array $data, ?Request $request = null): User
    {
        return DB::transaction(function () use ($actor, $data, $request) {
            $requestedRole = $data['role'] ?? UserRole::Employee->value;

            // Privilege escalation guard: Branch Admin cannot create Super Admin
            if (! $actor->isSuperAdmin() && $requestedRole === UserRole::SuperAdmin->value) {
                throw new AuthorizationException('Only Super Admin can assign Super Admin role.');
            }

            if (! $actor->isSuperAdmin() && $requestedRole === UserRole::BranchAdmin->value) {
                throw new AuthorizationException('Branch Admin cannot provision another Branch Admin.');
            }

            $branchId = $actor->isSuperAdmin()
                ? (int) $data['branch_id']
                : (int) $actor->branch_id;

            $branch = Branch::where('organization_id', $actor->organization_id)
                ->findOrFail($branchId);

            $departmentId = null;
            if (! empty($data['department_id'])) {
                $dept = Department::where('organization_id', $actor->organization_id)
                    ->where('branch_id', $branch->id)
                    ->findOrFail((int) $data['department_id']);
                $departmentId = $dept->id;
            }

            $nextSeq = User::withTrashed()->max('id') + 1;
            $employeeCode = $data['employee_code'] ?? sprintf('EMP-%04d', $nextSeq);

            $generatedPassword = $data['password'] ?? Str::password(14);

            $user = User::create([
                'organization_id' => $actor->organization_id,
                'branch_id' => $branch->id,
                'department_id' => $departmentId,
                'employee_code' => $employeeCode,
                'name' => $data['name'],
                'email' => $data['email'],
                'phone' => $data['phone'] ?? null,
                'password' => Hash::make($generatedPassword),
                'status' => $data['status'] ?? 'active',
                'email_verified_at' => now(),
            ]);

            $user->assignRole($requestedRole);
            $extension = $this->extensions->assignNextExtension($user, $data['extension_number'] ?? null);

            if (! empty($data['team_id'])) {
                $team = Team::where('organization_id', $actor->organization_id)
                    ->where('branch_id', $branch->id)
                    ->findOrFail((int) $data['team_id']);
                TeamMember::firstOrCreate(['team_id' => $team->id, 'user_id' => $user->id]);
            }

            EmployeeStatus::create([
                'user_id' => $user->id,
                'organization_id' => $actor->organization_id,
                'branch_id' => $branch->id,
                'status' => 'online',
            ]);

            UserPreference::create([
                'user_id' => $user->id,
                'theme' => 'aura-light',
                'accent' => 'iris',
                'density' => 'comfortable',
                'animation_intensity' => 'full',
                'timezone' => $actor->organization->timezone ?? 'UTC',
            ]);

            $this->audit->log($actor, 'employee.created', $user, [
                'role' => $requestedRole,
                'branch_id' => $branch->id,
                'extension' => $extension->extension_number,
            ], $request);

            $user->notify(new SystemAlertNotification(
                kind: 'info',
                title: 'Welcome to MY CONNECT',
                message: "Your extension #{$extension->extension_number} is active at {$branch->name}.",
                actionRoute: 'dashboard',
                branchId: $branch->id,
            ));

            return $user->load(['extension', 'presenceStatus', 'teams', 'roles', 'department']);
        });
    }
}
