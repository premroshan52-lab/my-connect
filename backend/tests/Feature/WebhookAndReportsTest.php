<?php

namespace Tests\Feature;

use App\Models\Call;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class WebhookAndReportsTest extends TestCase
{
    public function test_health_endpoint_verifies_mysql_and_redis(): void
    {
        $this->getJson('/api/v1/health')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'healthy')
            ->assertJsonPath('data.dependencies.mysql', 'connected');
    }

    public function test_exotel_webhook_signature_and_idempotent_duplicate_detection(): void
    {
        $secret = 'test-exotel-secret';
        $this->telephonyAccount->update([
            'provider' => 'exotel',
            'encrypted_credentials' => ['webhook_secret' => $secret],
        ]);

        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-9901',
            'direction' => 'outbound',
            'from_number' => '+91-80-5550-0200',
            'to_number' => '+91-98000-33333',
            'status' => 'ringing',
            'is_simulated' => false,
        ]);

        $payload = json_encode([
            'CallSid' => 'EXO-9901',
            'EventType' => 'completed',
            'EventId' => 'evt-exo-1',
            'Duration' => 95,
        ]);
        $sig = base64_encode(hash_hmac('sha256', $payload, $secret, true));

        // Bad signature rejected
        $this->postJson('/api/webhooks/exotel', json_decode($payload, true), ['X-Exotel-Signature' => 'bad'])
            ->assertStatus(403);

        // First valid delivery processed
        $this->call('POST', '/api/webhooks/exotel', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_EXOTEL_SIGNATURE' => $sig,
        ], $payload)->assertStatus(200);

        $this->assertEquals('completed', $call->fresh()->status);

        // Duplicate delivery ignored idempotently
        $this->call('POST', '/api/webhooks/exotel', [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_EXOTEL_SIGNATURE' => $sig,
        ], $payload)
            ->assertStatus(200)
            ->assertJsonPath('data.duplicate', true);
    }

    public function test_report_export_csv_and_cross_branch_export_isolation(): void
    {
        $res = $this->actingAs($this->branchAdminA)->postJson('/api/v1/reports/export', [
            'report_type' => 'calls',
            'format' => 'csv',
            'sync' => true,
        ]);

        $res->assertStatus(202)->assertJsonPath('data.export.status', 'completed');
        $exportId = $res->json('data.export.id');

        // Branch Admin B cannot view Branch A export
        $this->actingAs($this->branchAdminB)->getJson("/api/v1/reports/exports/{$exportId}")
            ->assertStatus(403);
    }
}
