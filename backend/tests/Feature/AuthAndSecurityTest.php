<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use Tests\TestCase;

class AuthAndSecurityTest extends TestCase
{
    public function test_unauthenticated_access_is_rejected_with_401(): void
    {
        $this->getJson('/api/v1/auth/me')->assertStatus(401);
        $this->getJson('/api/v1/leads')->assertStatus(401);
    }

    public function test_successful_login_and_session_restoration_and_logout(): void
    {
        $csrfRes = $this->withHeaders(['Origin' => 'http://localhost:5173'])
            ->get('/sanctum/csrf-cookie');
        $csrfRes->assertStatus(204);
        $xsrfCookie = collect($csrfRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'XSRF-TOKEN')?->getValue();

        $res = $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'X-XSRF-TOKEN' => (string) $xsrfCookie,
        ])->postJson('/api/v1/auth/login', [
            'email' => $this->employeeA->email,
            'password' => 'Demo@123',
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.role', UserRole::Employee->value)
            ->assertJsonPath('data.user.permissions.canAccessRecordings', false);

        $rotatedXsrf = collect($res->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'XSRF-TOKEN')?->getValue() ?? $xsrfCookie;

        $this->withHeaders(['Origin' => 'http://localhost:5173'])
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.user.email', $this->employeeA->email);

        $this->withHeaders([
            'Origin' => 'http://localhost:5173',
            'X-XSRF-TOKEN' => (string) $rotatedXsrf,
        ])->postJson('/api/v1/auth/logout')
            ->assertStatus(200);
    }

    public function test_mobile_token_login_and_logout(): void
    {
        $login = $this->postJson('/api/v1/auth/mobile/login', [
            'email' => $this->employeeA->email,
            'password' => 'Demo@123',
            'device_name' => 'Pixel 9 Pro',
        ]);

        $login->assertStatus(200)->assertJsonStructure(['data' => ['token', 'token_type', 'user']]);
        $token = $login->json('data.token');

        $this->withToken($token)->getJson('/api/v1/auth/me')->assertStatus(200);
        $this->withToken($token)->postJson('/api/v1/auth/mobile/logout')->assertStatus(200);
    }

    public function test_invalid_password_is_rejected(): void
    {
        $this->postJson('/api/v1/auth/login', [
            'email' => $this->employeeA->email,
            'password' => 'WrongPass123',
        ])->assertStatus(401);
    }

    public function test_deactivated_account_cannot_login(): void
    {
        $this->employeeA->update(['status' => 'inactive']);

        $this->postJson('/api/v1/auth/login', [
            'email' => $this->employeeA->email,
            'password' => 'Demo@123',
        ])->assertStatus(403);
    }

    public function test_branch_admin_cannot_escalate_to_super_admin_or_create_super_admin(): void
    {
        $this->actingAs($this->branchAdminA)
            ->postJson('/api/v1/employees', [
                'name' => 'Rogue Admin',
                'email' => 'rogue@test.example',
                'password' => 'StrongPass#123',
                'role' => UserRole::SuperAdmin->value,
                'branch_id' => $this->branchA->id,
            ])
            ->assertStatus(403);

        $this->actingAs($this->branchAdminA)
            ->putJson("/api/v1/employees/{$this->employeeA->id}", [
                'role' => UserRole::SuperAdmin->value,
            ])
            ->assertStatus(403);
    }

    public function test_user_presence_update_and_heartbeat(): void
    {
        $this->actingAs($this->employeeA)
            ->putJson('/api/v1/user/presence', ['status' => 'available'])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'online');

        $this->actingAs($this->employeeA)
            ->postJson('/api/v1/user/presence/heartbeat')
            ->assertStatus(200)
            ->assertJsonPath('data.ttl_seconds', 90);
    }

    public function test_super_admin_proxied_origin_login_returns_non_empty_user_payload_and_persists_session(): void
    {
        $origin = 'https://my-connect-smoky.vercel.app';
        $csrfRes = $this->withHeaders(['Origin' => $origin])
            ->get('/sanctum/csrf-cookie');
        $csrfRes->assertStatus(204);

        $xsrfCookie = collect($csrfRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'XSRF-TOKEN')?->getValue();

        $res = $this->withHeaders([
            'Origin' => $origin,
            'X-XSRF-TOKEN' => (string) $xsrfCookie,
        ])->postJson('/api/v1/auth/login', [
            'email' => $this->superAdmin->email,
            'password' => 'Demo@123',
            'remember' => true,
        ]);

        $res->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.id', (string) $this->superAdmin->id)
            ->assertJsonPath('data.user.role', UserRole::SuperAdmin->value);

        $this->assertNotEmpty($res->getContent());

        $rotatedXsrf = collect($res->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'XSRF-TOKEN')?->getValue() ?? $xsrfCookie;

        $this->withHeaders(['Origin' => $origin])
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.user.id', (string) $this->superAdmin->id)
            ->assertJsonPath('data.user.role', UserRole::SuperAdmin->value);

        $this->withHeaders([
            'Origin' => $origin,
            'X-XSRF-TOKEN' => (string) $rotatedXsrf,
        ])->postJson('/api/v1/auth/logout')
            ->assertStatus(200);
    }
}
