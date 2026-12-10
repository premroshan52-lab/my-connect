<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\Audit\AuditService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class RotateAdminPasswordCommand extends Command
{
    protected $signature = 'myconnect:rotate-password {email : Email address of the account to update} {--password= : Optional non-interactive password (prefer interactive prompt)}';

    protected $description = 'Securely rotate an administrator or user password without deleting database records';

    public function handle(AuditService $audit): int
    {
        $email = (string) $this->argument('email');
        $user = User::where('email', $email)->first();

        if (! $user) {
            $this->error("Account not found for {$email}.");
            return self::FAILURE;
        }

        $password = (string) ($this->option('password') ?: $this->secret('Enter new strong password (min 12 chars, mixed case, number, symbol)'));

        if (! $this->option('password')) {
            $confirm = (string) $this->secret('Confirm new password');
            if (! hash_equals($password, $confirm)) {
                $this->error('Password confirmation does not match.');
                return self::FAILURE;
            }
        }

        $validator = Validator::make(
            ['password' => $password],
            ['password' => ['required', Password::min(12)->mixedCase()->numbers()->symbols()]]
        );

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $msg) {
                $this->error($msg);
            }
            return self::FAILURE;
        }

        $user->forceFill([
            'password' => Hash::make($password),
        ])->save();

        // Revoke active mobile tokens so compromised credentials cannot persist
        $user->tokens()->delete();

        $audit->log($user, 'auth.password_rotated', $user, ['via' => 'artisan_cli']);

        $this->info("Password updated securely for {$user->email}. Existing API tokens revoked.");

        return self::SUCCESS;
    }
}
