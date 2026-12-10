<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\Branch;
use App\Models\Organization;
use App\Models\User;
use App\Models\UserPreference;
use App\Services\Organization\ExtensionGeneratorService;
use Database\Seeders\RolesAndPermissionsSeeder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ProvisionSuperAdminCommand extends Command
{
    protected $signature = 'myconnect:provision-admin
        {--org= : Organization name}
        {--code=ORG-01 : Organization code}
        {--currency=INR : Default currency (INR, USD, EUR)}
        {--timezone=Asia/Kolkata : Default timezone}
        {--branch=Headquarters : Initial branch name}
        {--name= : Super Admin full name}
        {--email= : Super Admin email}
        {--password= : Initial password (min 10 chars)}';

    protected $description = 'Securely provision an initial organization and Super Admin account for production onboarding.';

    public function handle(ExtensionGeneratorService $extensions): int
    {
        $this->call(RolesAndPermissionsSeeder::class);

        $orgName = $this->option('org') ?: $this->ask('Organization name');
        $name = $this->option('name') ?: $this->ask('Super Admin full name');
        $email = $this->option('email') ?: $this->ask('Super Admin email');
        $password = $this->option('password') ?: $this->secret('Super Admin password (min 10 chars)');

        if (! $orgName || ! $name || ! $email || strlen((string) $password) < 10) {
            $this->error('Organization, name, email, and a password of at least 10 characters are required.');
            return self::FAILURE;
        }

        if (User::where('email', $email)->exists()) {
            $this->error("A user with email {$email} already exists.");
            return self::FAILURE;
        }

        DB::transaction(function () use ($orgName, $name, $email, $password, $extensions) {
            $org = Organization::create([
                'name' => $orgName,
                'code' => strtoupper((string) $this->option('code')),
                'timezone' => (string) $this->option('timezone'),
                'currency' => strtoupper((string) $this->option('currency')),
                'status' => 'active',
            ]);

            $branch = Branch::create([
                'organization_id' => $org->id,
                'name' => (string) $this->option('branch'),
                'code' => 'HQ',
                'status' => 'active',
            ]);

            $user = User::create([
                'organization_id' => $org->id,
                'branch_id' => $branch->id,
                'employee_code' => 'EMP-0001',
                'name' => $name,
                'email' => $email,
                'password' => Hash::make((string) $password),
                'status' => 'active',
                'email_verified_at' => now(),
            ]);

            $user->assignRole(UserRole::SuperAdmin->value);
            $extensions->assignNextExtension($user, '100');

            UserPreference::create([
                'user_id' => $user->id,
                'theme' => 'aura-light',
                'accent' => 'iris',
                'density' => 'comfortable',
                'animation_intensity' => 'full',
                'timezone' => $org->timezone,
            ]);
        });

        $this->info("Provisioned organization '{$orgName}' and Super Admin '{$email}'.");
        return self::SUCCESS;
    }
}
