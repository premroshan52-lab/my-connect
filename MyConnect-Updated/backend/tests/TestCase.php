<?php

namespace Tests;

use App\Enums\UserRole;
use App\Enums\VirtualNumberPurpose;
use App\Models\Branch;
use App\Models\EmployeeStatus;
use App\Models\Organization;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\TelephonyAccount;
use App\Models\User;
use App\Models\VirtualNumber;
use App\Services\Organization\ExtensionGeneratorService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Hash;

abstract class TestCase extends BaseTestCase
{
    use RefreshDatabase;

    protected Organization $org;
    protected Branch $branchA;
    protected Branch $branchB;
    protected Team $teamA;
    protected User $superAdmin;
    protected User $branchAdminA;
    protected User $branchAdminB;
    protected User $teamLeaderA;
    protected User $employeeA;
    protected User $employeeB;
    protected TelephonyAccount $telephonyAccount;

    protected function beforeRefreshingDatabase(): void
    {
        if (\Illuminate\Support\Facades\DB::connection()->getDatabaseName() !== 'myconnect_test') {
            throw new \RuntimeException('Refusing to run destructive tests outside myconnect_test!');
        }
    }

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolesAndPermissionsSeeder::class);
        $this->seedIsolatedTestTopology();
    }

    protected function seedIsolatedTestTopology(): void
    {
        $ext = app(ExtensionGeneratorService::class);
        $pw = Hash::make('Demo@123');

        $this->org = Organization::create([
            'name' => 'Test Enterprise Org',
            'code' => 'TEST-ORG',
            'timezone' => 'UTC',
            'currency' => 'USD',
            'status' => 'active',
        ]);

        $this->branchA = Branch::create([
            'organization_id' => $this->org->id,
            'name' => 'Coimbatore',
            'code' => 'CBE',
            'status' => 'active',
        ]);

        $this->branchB = Branch::create([
            'organization_id' => $this->org->id,
            'name' => 'Chennai',
            'code' => 'MAA',
            'status' => 'active',
        ]);

        $this->telephonyAccount = TelephonyAccount::create([
            'organization_id' => $this->org->id,
            'provider' => 'mock',
            'account_reference' => 'TEST-MOCK-01',
            'encrypted_credentials' => ['mode' => 'mock'],
            'status' => 'active',
        ]);

        VirtualNumber::create([
            'organization_id' => $this->org->id,
            'telephony_account_id' => $this->telephonyAccount->id,
            'phone_number' => '+91-80-5550-0100',
            'purpose' => VirtualNumberPurpose::Incoming->value,
            'status' => 'active',
        ]);

        VirtualNumber::create([
            'organization_id' => $this->org->id,
            'telephony_account_id' => $this->telephonyAccount->id,
            'phone_number' => '+91-80-5550-0200',
            'purpose' => VirtualNumberPurpose::Outgoing->value,
            'status' => 'active',
        ]);

        $makeUser = function (string $code, string $name, string $email, Branch $branch, string $role) use ($pw, $ext): User {
            $u = User::create([
                'organization_id' => $this->org->id,
                'branch_id' => $branch->id,
                'employee_code' => $code,
                'name' => $name,
                'email' => $email,
                'phone' => '+91-90000-00000',
                'password' => $pw,
                'status' => 'active',
                'email_verified_at' => now(),
            ]);
            $u->assignRole($role);
            $ext->assignNextExtension($u);
            EmployeeStatus::create([
                'user_id' => $u->id,
                'organization_id' => $this->org->id,
                'branch_id' => $branch->id,
                'status' => 'online',
            ]);
            return $u;
        };

        $this->superAdmin = $makeUser('T-001', 'Super Admin', 'sa@test.example', $this->branchA, UserRole::SuperAdmin->value);
        $this->branchAdminA = $makeUser('T-002', 'Branch Admin A', 'ba.a@test.example', $this->branchA, UserRole::BranchAdmin->value);
        $this->branchAdminB = $makeUser('T-003', 'Branch Admin B', 'ba.b@test.example', $this->branchB, UserRole::BranchAdmin->value);
        $this->teamLeaderA = $makeUser('T-004', 'Team Leader A', 'tl.a@test.example', $this->branchA, UserRole::TeamLeader->value);
        $this->employeeA = $makeUser('T-005', 'Employee A', 'emp.a@test.example', $this->branchA, UserRole::Employee->value);
        $this->employeeB = $makeUser('T-006', 'Employee B', 'emp.b@test.example', $this->branchB, UserRole::Employee->value);

        $this->teamA = Team::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'leader_id' => $this->teamLeaderA->id,
            'name' => 'Pod Alpha',
            'target' => 30,
            'status' => 'active',
        ]);
        TeamMember::create(['team_id' => $this->teamA->id, 'user_id' => $this->teamLeaderA->id]);
        TeamMember::create(['team_id' => $this->teamA->id, 'user_id' => $this->employeeA->id]);
    }
}
