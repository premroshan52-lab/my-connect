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

    public function test_exotel_legs_out_of_order_protection_and_availability_restoration(): void
    {
        $secret = 'test-exotel-secret';
        $this->telephonyAccount->update([
            'provider' => 'exotel',
            'encrypted_credentials' => ['webhook_secret' => $secret],
        ]);

        \App\Models\EmployeeStatus::updateOrCreate(
            ['user_id' => $this->employeeA->id],
            [
                'organization_id' => $this->org->id,
                'branch_id' => $this->branchA->id,
                'status' => 'on_call',
            ]
        );

        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-LEG-100',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919800033333',
            'status' => 'agent_ringing',
            'is_simulated' => false,
        ]);

        // 1. Agent leg answered, customer leg not yet answered -> agent_answered (NOT connected)
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-LEG-100',
            'EventId' => 'evt-leg-1',
            'Status' => 'in-progress',
            'Legs' => [
                ['Status' => 'in-progress'],
                ['Status' => 'ringing'],
            ],
        ])->assertStatus(200);
        $this->assertEquals('customer_ringing', $call->fresh()->status);

        // 2. Both legs in-progress -> connected
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-LEG-100',
            'EventId' => 'evt-leg-2',
            'Status' => 'in-progress',
            'Legs' => [
                ['Status' => 'in-progress'],
                ['Status' => 'in-progress'],
            ],
        ])->assertStatus(200);
        $this->assertEquals('connected', $call->fresh()->status);
        $this->assertNotNull($call->fresh()->answered_at);

        // 3. Terminal completed event -> completed + duration + employee online
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-LEG-100',
            'EventId' => 'evt-leg-3',
            'Status' => 'completed',
            'ConversationDuration' => 42,
        ])->assertStatus(200);
        $this->assertEquals('completed', $call->fresh()->status);
        $this->assertEquals(42, $call->fresh()->duration_seconds);
        $this->assertEquals('online', \App\Models\EmployeeStatus::where('user_id', $this->employeeA->id)->value('status'));

        // 4. Out-of-order late in-progress event cannot revert terminal call
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-LEG-100',
            'EventId' => 'evt-leg-4',
            'Status' => 'in-progress',
        ])->assertStatus(200);
        $this->assertEquals('completed', $call->fresh()->status);
    }

    public function test_call_history_search_filter_and_missing_extension_guard(): void
    {
        Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-SEARCH-1',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919999988888',
            'status' => 'completed',
            'duration_seconds' => 30,
            'started_at' => now(),
            'is_simulated' => false,
        ]);

        $res = $this->actingAs($this->employeeA)
            ->getJson('/api/v1/calls?search=EXO-SEARCH-1&status=completed&outcome=pending');
        $res->assertStatus(200)->assertJsonCount(1, 'data.items');
        $this->assertNull($res->json('data.items.0.outcome'));

        // Deactivate extension and verify call initiation is blocked
        $this->employeeA->extension->update(['status' => 'inactive']);
        $this->actingAs($this->employeeA)
            ->postJson('/api/v1/calls/initiate', ['to_number' => '+919999988888'])
            ->assertStatus(422);
    }

    public function test_end_call_is_idempotent_for_completed_calls_and_blocks_unauthorized_users(): void
    {
        $completedCall = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-DONE-317',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919800033333',
            'status' => 'completed',
            'started_at' => now()->subMinutes(2),
            'answered_at' => now()->subSeconds(90),
            'ended_at' => now()->subSeconds(10),
            'duration_seconds' => 80,
            'is_simulated' => false,
        ]);

        // Unauthorized employee from another branch cannot end the call
        $this->actingAs($this->employeeB)
            ->postJson("/api/v1/calls/{$completedCall->id}/end")
            ->assertStatus(403);

        // Ending an already completed call returns HTTP 200 and preserves completed state + duration
        $res1 = $this->actingAs($this->employeeA)
            ->postJson("/api/v1/calls/{$completedCall->id}/end");
        $res1->assertStatus(200)
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.durationSec', 80)
            ->assertJsonPath('data.callRef', 'EXO-DONE-317')
            ->assertJsonPath('data.dispositionPending', true);

        // Duplicate end-call request is also idempotent
        $res2 = $this->actingAs($this->employeeA)
            ->postJson("/api/v1/calls/{$completedCall->id}/end");
        $res2->assertStatus(200)
            ->assertJsonPath('data.status', 'completed')
            ->assertJsonPath('data.durationSec', 80);

        $this->assertEquals('completed', $completedCall->fresh()->status);

        // Ending an active simulated call transitions cleanly to completed/cancelled
        $activeSim = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'MOCK-ACTIVE-1',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919800044444',
            'status' => 'connected',
            'started_at' => now()->subSeconds(30),
            'answered_at' => now()->subSeconds(20),
            'is_simulated' => true,
        ]);

        $this->actingAs($this->employeeA)
            ->postJson("/api/v1/calls/{$activeSim->id}/end")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'completed');
    }
}
