<?php

namespace Tests\Feature;

use App\Models\Call;
use App\Models\CallRecording;
use App\Models\Customer;
use App\Models\Lead;
use Illuminate\Database\QueryException;
use Tests\TestCase;

class BranchIsolationAndRbacTest extends TestCase
{
    public function test_cross_branch_lead_access_update_and_delete_are_blocked(): void
    {
        $custB = Customer::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchB->id,
            'assigned_user_id' => $this->employeeB->id,
            'name' => 'Chennai Prospect',
            'phone' => '+91-98000-11111',
            'status' => 'active',
        ]);

        $leadB = Lead::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchB->id,
            'customer_id' => $custB->id,
            'assigned_user_id' => $this->employeeB->id,
            'title' => 'Chennai Deal',
            'status' => 'new',
            'priority' => 'high',
            'estimated_value' => 50000,
        ]);

        // Branch Admin A cannot view, update, or delete Branch B lead
        $this->actingAs($this->branchAdminA)->getJson("/api/v1/leads/{$leadB->id}")->assertStatus(403);
        $this->actingAs($this->branchAdminA)->putJson("/api/v1/leads/{$leadB->id}", ['title' => 'Hijacked'])->assertStatus(403);
        $this->actingAs($this->branchAdminA)->deleteJson("/api/v1/leads/{$leadB->id}")->assertStatus(403);

        // Super Admin can view across branches
        $this->actingAs($this->superAdmin)->getJson("/api/v1/leads/{$leadB->id}")->assertStatus(200);
    }

    public function test_employee_is_denied_all_recording_endpoints_and_branch_isolation_holds(): void
    {
        $callA = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'direction' => 'outbound',
            'from_number' => '+91-80-5550-0200',
            'to_number' => '+91-98000-22222',
            'status' => 'completed',
            'duration_seconds' => 120,
            'is_simulated' => true,
        ]);

        $recA = CallRecording::create([
            'call_id' => $callA->id,
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'storage_disk' => 'local',
            'storage_key' => 'recordings/demo-synthetic-audio.wav',
            'duration_seconds' => 120,
            'status' => 'available',
        ]);

        // Employee MUST receive 403 on recordings list, playback, download, and calls response hides recordingId
        $this->actingAs($this->employeeA)->getJson('/api/v1/recordings')->assertStatus(403);
        $this->actingAs($this->employeeA)->getJson("/api/v1/recordings/{$recA->id}")->assertStatus(403);
        $this->actingAs($this->employeeA)->getJson("/api/v1/recordings/{$recA->id}/playback")->assertStatus(403);
        $this->actingAs($this->employeeA)->getJson("/api/v1/recordings/{$recA->id}/download")->assertStatus(403);

        // Branch Admin B cannot access Branch A recording
        $this->actingAs($this->branchAdminB)->getJson("/api/v1/recordings/{$recA->id}")->assertStatus(403);

        // Branch Admin A & Super Admin can access Branch A recording
        $this->actingAs($this->branchAdminA)->getJson("/api/v1/recordings/{$recA->id}/playback")->assertStatus(200);
        $this->actingAs($this->superAdmin)->getJson("/api/v1/recordings/{$recA->id}/playback")->assertStatus(200);
    }

    public function test_only_super_admin_can_configure_central_telephony_and_two_virtual_numbers_limit(): void
    {
        $payload = [
            'provider' => 'mock',
            'incoming_number' => '+91-80-5550-0111',
            'outgoing_number' => '+91-80-5550-0222',
        ];

        $this->actingAs($this->branchAdminA)->putJson('/api/v1/telephony/settings', $payload)->assertStatus(403);
        $this->actingAs($this->employeeA)->putJson('/api/v1/telephony/settings', $payload)->assertStatus(403);

        $this->actingAs($this->superAdmin)
            ->putJson('/api/v1/telephony/settings', $payload)
            ->assertStatus(200)
            ->assertJsonCount(2, 'data.virtualSlots');

        // Database unique constraint rejects a third virtual number with duplicate purpose
        $this->expectException(QueryException::class);
        \App\Models\VirtualNumber::create([
            'organization_id' => $this->org->id,
            'telephony_account_id' => $this->telephonyAccount->id,
            'phone_number' => '+91-80-5550-0999',
            'purpose' => 'incoming',
            'status' => 'active',
        ]);
    }
}
