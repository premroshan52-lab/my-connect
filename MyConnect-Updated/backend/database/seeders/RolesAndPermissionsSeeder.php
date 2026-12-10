<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolesAndPermissionsSeeder extends Seeder
{
    public const ALL_PERMISSIONS = [
        'branches.view',
        'branches.manage',
        'departments.manage',
        'teams.view',
        'teams.manage',
        'employees.view',
        'employees.manage',
        'extensions.manage',
        'permissions.manage',
        'telephony.configure',
        'customers.view',
        'customers.manage',
        'leads.view',
        'leads.manage',
        'leads.assign',
        'leads.import',
        'calls.initiate',
        'calls.view',
        'calls.dispose',
        'recordings.view',
        'recordings.download',
        'followups.view',
        'followups.manage',
        'analytics.view',
        'operations.view',
        'reports.export',
        'audit.view',
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::ALL_PERMISSIONS as $perm) {
            Permission::findOrCreate($perm, 'web');
        }

        $superAdmin = Role::findOrCreate(UserRole::SuperAdmin->value, 'web');
        $superAdmin->syncPermissions(self::ALL_PERMISSIONS);

        $branchAdmin = Role::findOrCreate(UserRole::BranchAdmin->value, 'web');
        $branchAdmin->syncPermissions([
            'branches.view',
            'departments.manage',
            'teams.view',
            'teams.manage',
            'employees.view',
            'employees.manage',
            'extensions.manage',
            'customers.view',
            'customers.manage',
            'leads.view',
            'leads.manage',
            'leads.assign',
            'leads.import',
            'calls.initiate',
            'calls.view',
            'calls.dispose',
            'recordings.view',
            'recordings.download',
            'followups.view',
            'followups.manage',
            'analytics.view',
            'operations.view',
            'reports.export',
        ]);

        $teamLeader = Role::findOrCreate(UserRole::TeamLeader->value, 'web');
        $teamLeader->syncPermissions([
            'teams.view',
            'employees.view',
            'customers.view',
            'customers.manage',
            'leads.view',
            'leads.manage',
            'leads.assign',
            'leads.import',
            'calls.initiate',
            'calls.view',
            'calls.dispose',
            'recordings.view',
            'followups.view',
            'followups.manage',
            'analytics.view',
            'reports.export',
        ]);

        // Employee MUST NEVER receive recordings.view, recordings.download, or telephony.configure
        $employee = Role::findOrCreate(UserRole::Employee->value, 'web');
        $employee->syncPermissions([
            'customers.view',
            'customers.manage',
            'leads.view',
            'leads.manage',
            'calls.initiate',
            'calls.view',
            'calls.dispose',
            'followups.view',
            'followups.manage',
            'analytics.view',
        ]);
    }
}
