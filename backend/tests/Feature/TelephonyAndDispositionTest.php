<?php

namespace Tests\Feature;

use App\Models\Customer;
use App\Models\FollowUp;
use App\Models\Lead;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Config;
use Tests\TestCase;

class TelephonyAndDispositionTest extends TestCase
{
    public function test_unique_extensions_and_mock_call_lifecycle_and_disposition(): void
    {
        $this->assertNotEquals(
            $this->employeeA->extension->extension_number,
            $this->employeeB->extension->extension_number
        );

        $customer = Customer::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'assigned_user_id' => $this->employeeA->id,
            'name' => 'Anil Menon',
            'phone' => '+91-98444-55667',
            'status' => 'active',
        ]);

        $lead = Lead::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'customer_id' => $customer->id,
            'assigned_user_id' => $this->employeeA->id,
            'title' => 'Menon Enterprise',
            'status' => 'assigned',
            'priority' => 'high',
            'estimated_value' => 42000,
        ]);

        // Initiate outbound mock call
        $init = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'lead_id' => $lead->id,
        ]);
        $init->assertStatus(201)->assertJsonPath('data.isSimulated', true);
        $callId = $init->json('data.id');

        // Duplicate simultaneous active call prevented
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'lead_id' => $lead->id,
        ])->assertStatus(422);

        // Answer, hold, resume, end
        $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$callId}/answer")->assertStatus(200);
        $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$callId}/hold")->assertStatus(200);
        $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$callId}/resume")->assertStatus(200);
        $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$callId}/end")->assertStatus(200);

        // Submit disposition -> updates lead & creates follow-up
        $disp = $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$callId}/disposition", [
            'outcome' => 'follow_up_required',
            'notes' => 'Requested pricing sheet tomorrow.',
            'follow_up_required' => true,
            'follow_up_at' => now()->addDay()->toIso8601String(),
        ]);
        $disp->assertStatus(201);

        // Duplicate disposition rejected
        $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$callId}/disposition", [
            'outcome' => 'interested',
        ])->assertStatus(422);

        $this->assertEquals('follow_up', $lead->fresh()->status);
        $this->assertEquals(1, FollowUp::where('call_id', $callId)->count());
    }

    public function test_private_websocket_channel_authorization_rejects_unauthorized_branch(): void
    {
        Config::set('broadcasting.default', 'reverb');
        Broadcast::setDefaultDriver('reverb');
        require base_path('routes/channels.php');

        // Employee A cannot subscribe to Branch B private channel
        $this->actingAs($this->employeeA)
            ->postJson('/broadcasting/auth', [
                'socket_id' => '1234.5678',
                'channel_name' => "private-branch.{$this->branchB->id}",
            ])
            ->assertStatus(403);

        // Employee A can subscribe to their own user channel
        $this->actingAs($this->employeeA)
            ->postJson('/broadcasting/auth', [
                'socket_id' => '1234.5678',
                'channel_name' => "private-user.{$this->employeeA->id}",
            ])
            ->assertStatus(200);
    }
}
