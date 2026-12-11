<?php

namespace Tests\Feature;

use App\Enums\VirtualNumberPurpose;
use App\Models\Call;
use App\Models\CallRoutingReservation;
use App\Models\Customer;
use App\Models\EmployeeStatus;
use App\Models\FollowUp;
use App\Models\Lead;
use App\Models\Organization;
use App\Models\User;
use App\Models\VirtualNumber;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class IncomingCallRoutingTest extends TestCase
{
    private VirtualNumber $incomingVn;

    private string $webhookSecret = 'incoming-test-secret';

    protected function setUp(): void
    {
        parent::setUp();

        $this->telephonyAccount->update([
            'provider' => 'exotel',
            'encrypted_credentials' => ['webhook_secret' => $this->webhookSecret],
        ]);

        $this->incomingVn = VirtualNumber::updateOrCreate(
            [
                'organization_id' => $this->org->id,
                'purpose' => VirtualNumberPurpose::Incoming->value,
            ],
            [
                'telephony_account_id' => $this->telephonyAccount->id,
                'phone_number' => '08047360200',
                'status' => 'active',
            ]
        );

        EmployeeStatus::updateOrCreate(
            ['user_id' => $this->employeeA->id],
            [
                'organization_id' => $this->org->id,
                'branch_id' => $this->branchA->id,
                'status' => 'online',
            ]
        );

        $this->employeeA->update(['phone' => '09876543210']);
        $this->employeeB->update(['phone' => '9876543211']);

        // Ensure admin fixtures are offline so routing tests target employeeA / employeeB deterministically
        EmployeeStatus::whereNotIn('user_id', [$this->employeeA->id, $this->employeeB->id])
            ->update(['status' => 'offline']);
    }

    public function test_known_caller_routes_to_assigned_available_employee_and_returns_programmable_connect_e164_json(): void
    {
        Config::set('telephony.recording_enabled', true);
        Config::set('telephony.recording_consent_required', true);
        $customer = Customer::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'assigned_user_id' => $this->employeeA->id,
            'name' => 'Ramesh Kumar',
            'phone' => '+919900112233',
            'status' => 'active',
        ]);

        $response = $this->get('/api/webhooks/exotel/route?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1001',
            'CallFrom' => '09900112233',
            'CallTo' => '08047360200',
        ]));

        $response->assertStatus(200)
            ->assertJson([
                'fetch_after_attempt' => false,
                'destination' => [
                    'numbers' => ['+919876543210'],
                ],
                'record' => false,
            ]);

        $call = Call::where('provider_call_id', 'EXO-IN-1001')->firstOrFail();
        $this->assertSame('inbound', $call->direction);
        $this->assertSame($customer->id, $call->customer_id);
        $this->assertSame($this->employeeA->id, $call->user_id);
        $this->assertSame('assigned_owner', $call->routing_strategy);
        $this->assertSame('not_authorized', $call->recording_status);
        $this->assertFalse($call->recording_consent_acknowledged);
    }

    public function test_unknown_caller_creates_unassigned_lead_without_consent_and_routes_when_owner_unavailable(): void
    {
        // Make employeeA offline so fallback branch/org employeeB handles it
        EmployeeStatus::where('user_id', $this->employeeA->id)->update(['status' => 'offline']);
        EmployeeStatus::updateOrCreate(
            ['user_id' => $this->employeeB->id],
            [
                'organization_id' => $this->org->id,
                'branch_id' => $this->branchB->id,
                'status' => 'online',
            ]
        );

        $response = $this->get('/api/webhooks/exotel/route?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1002',
            'CallFrom' => '+919112233445',
            'CallTo' => '08047360200',
        ]));

        $response->assertStatus(200)
            ->assertJsonPath('destination.numbers.0', '+919876543211');

        $customer = Customer::where('phone', '+919112233445')->firstOrFail();
        $this->assertFalse((bool) $customer->do_not_call);
        $this->assertSame('pending', $customer->consent_status);
        $this->assertTrue(Lead::where('customer_id', $customer->id)->exists());
    }

    public function test_concurrent_calls_do_not_double_reserve_same_employee_and_missed_creates_deduplicated_followup(): void
    {
        // Only employeeA is online
        EmployeeStatus::where('user_id', $this->employeeB->id)->update(['status' => 'offline']);

        $first = $this->get('/api/webhooks/exotel/route?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1003',
            'CallFrom' => '+919811112222',
            'CallTo' => '08047360200',
        ]));
        $first->assertStatus(200)
            ->assertJsonPath('destination.numbers.0', '+919876543210');

        // Second simultaneous incoming call cannot reserve employeeA; becomes missed
        $second = $this->get('/api/webhooks/exotel/route?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1004',
            'CallFrom' => '+919833334444',
            'CallTo' => '08047360200',
        ]));
        $second->assertStatus(404);

        $missedCall = Call::where('provider_call_id', 'EXO-IN-1004')->firstOrFail();
        $this->assertSame('missed', $missedCall->status);
        $this->assertTrue($missedCall->missed_follow_up_created);
        $this->assertSame(1, FollowUp::where('call_id', $missedCall->id)->count());

        // Duplicate missed webhook must not create a second follow-up
        $this->get('/api/webhooks/exotel/incoming-status?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1004',
            'Status' => 'no-answer',
            'Timestamp' => '2026-12-12T10:00:00Z',
        ]))->assertStatus(200);

        $this->assertSame(1, FollowUp::where('call_id', $missedCall->id)->count());
    }

    public function test_invalid_webhook_auth_rejected_and_status_lifecycle_preserves_conversation_duration_and_releases_reservation(): void
    {
        $this->get('/api/webhooks/exotel/incoming?token=wrong-secret&CallSid=X&CallFrom=+919800011111&CallTo=08047360200')
            ->assertStatus(403);

        Config::set('telephony.recording_enabled', true);
        Config::set('telephony.recording_consent_required', true);

        // Invalid branch_id / department_id rejected with 422
        $this->get('/api/webhooks/exotel/route?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-BAD-BRANCH',
            'CallFrom' => '+919855556666',
            'CallTo' => '08047360200',
            'branch_id' => 999999,
        ]))->assertStatus(422);

        // Incoming call recording stays disabled until verified consent is implemented
        $this->get('/api/webhooks/exotel/incoming?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1005',
            'CallFrom' => '+919855556666',
            'CallTo' => '08047360200',
            'Digits' => '1',
        ]))->assertStatus(200);

        $call = Call::where('provider_call_id', 'EXO-IN-1005')->firstOrFail();
        $this->assertFalse($call->recording_consent_acknowledged);
        $this->assertSame('not_authorized', $call->recording_status);
        $this->assertSame(1, CallRoutingReservation::where('call_id', $call->id)->where('status', 'active')->count());

        // Webhook token must never be stored in sanitized_payload
        $webhookRow = \App\Models\WebhookEvent::where('external_event_id', 'in:EXO-IN-1005:incoming')->firstOrFail();
        $this->assertArrayNotHasKey('token', $webhookRow->sanitized_payload);

        // Agent answers
        $this->get('/api/webhooks/exotel/agent-event?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1005',
            'Status' => 'in-progress',
        ]))->assertStatus(200);
        $this->assertSame('connected', $call->fresh()->status);

        // Terminal status with ConversationDuration=19 and generic Duration=35
        Queue::fake();
        $this->get('/api/webhooks/exotel/incoming-status?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1005',
            'Status' => 'completed',
            'ConversationDuration' => 19,
            'Duration' => 35,
            'Timestamp' => 't1',
        ]))->assertStatus(200);

        $call->refresh();
        $this->assertSame('completed', $call->status);
        $this->assertSame(19, $call->duration_seconds);
        $this->assertSame(35, $call->total_duration_seconds);
        $this->assertSame(0, CallRoutingReservation::where('call_id', $call->id)->where('status', 'active')->count());
        $this->assertSame('online', EmployeeStatus::where('user_id', $this->employeeA->id)->value('status'));

        // Out-of-order ringing webhook after completed must NOT revert status
        $this->get('/api/webhooks/exotel/agent-event?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1005',
            'Status' => 'ringing',
            'Timestamp' => 't2',
        ]))->assertStatus(200);

        $this->assertSame('completed', $call->fresh()->status);
    }

    public function test_cross_org_isolation_and_employee_denied_recording_access(): void
    {
        $otherOrg = Organization::create([
            'name' => 'Other Org',
            'code' => 'OTH',
            'status' => 'active',
        ]);

        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-IN-1006',
            'direction' => 'inbound',
            'from_number' => '+919866667777',
            'to_number' => '08047360200',
            'status' => 'completed',
            'duration_seconds' => 10,
            'is_simulated' => false,
        ]);

        // Employee cannot see recordings or other branch calls
        $this->actingAs($this->employeeA)
            ->getJson('/api/v1/recordings')
            ->assertStatus(403);

        $otherUser = User::factory()->create([
            'organization_id' => $otherOrg->id,
            'employee_code' => 'OTH-001',
            'status' => 'active',
        ]);

        $this->actingAs($otherUser)
            ->getJson("/api/v1/calls/{$call->id}")
            ->assertStatus(403);
    }

    public function test_passthru_extracts_agent_leg_oncall_duration_and_handles_placeholder_endtime(): void
    {
        $this->get('/api/webhooks/exotel/incoming?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1007',
            'CallFrom' => '+919877778888',
            'CallTo' => '08047360200',
        ]))->assertStatus(200);

        // ConversationDuration absent; DialCallDuration=40 (must NOT be used as conversation duration);
        // Legs[0] has answered agent leg OnCallDuration=23; EndTime is placeholder 0000-00-00 00:00:00
        $this->postJson('/api/webhooks/exotel/incoming-status?token=' . $this->webhookSecret, [
            'CallSid' => 'EXO-IN-1007',
            'CallStatus' => 'completed',
            'DialCallStatus' => 'completed',
            'CallType' => 'completed',
            'DialCallDuration' => 40,
            'EndTime' => '0000-00-00 00:00:00',
            'Legs' => [
                ['Status' => 'completed', 'Number' => '+919876543210', 'OnCallDuration' => 23],
            ],
        ])->assertStatus(200);

        $call = Call::where('provider_call_id', 'EXO-IN-1007')->firstOrFail();
        $this->assertSame('completed', $call->status);
        $this->assertSame(23, $call->duration_seconds);
        $this->assertSame(40, $call->total_duration_seconds);
        $this->assertNotNull($call->ended_at);
        $this->assertGreaterThanOrEqual(2020, $call->ended_at->year);
        $this->assertSame(0, CallRoutingReservation::where('call_id', $call->id)->where('status', 'active')->count());
    }

    public function test_missing_dial_call_status_with_call_type_incomplete_and_client_hangup_never_marks_completed(): void
    {
        Queue::fake();

        // Case A: CallType=incomplete with CallStatus=completed and empty DialCallStatus
        $this->get('/api/webhooks/exotel/incoming?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1008',
            'CallFrom' => '+919888889999',
            'CallTo' => '08047360200',
        ]))->assertStatus(200);

        $this->get('/api/webhooks/exotel/incoming-status?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1008',
            'CallStatus' => 'completed',
            'DialCallStatus' => '',
            'CallType' => 'incomplete',
            'DialCallDuration' => 18,
        ]))->assertStatus(200);

        $incomplete = Call::where('provider_call_id', 'EXO-IN-1008')->firstOrFail();
        $this->assertSame('missed', $incomplete->status);
        $this->assertSame(0, $incomplete->duration_seconds);
        Queue::assertPushed(\App\Jobs\ReconcileExotelCallJob::class);

        // Case B: CallType=client-hangup with CallStatus=completed and missing DialCallStatus
        $this->get('/api/webhooks/exotel/incoming?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1009',
            'CallFrom' => '+919899990000',
            'CallTo' => '08047360200',
        ]))->assertStatus(200);

        $this->get('/api/webhooks/exotel/incoming-status?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1009',
            'CallStatus' => 'completed',
            'CallType' => 'client-hangup',
        ]))->assertStatus(200);

        $hangup = Call::where('provider_call_id', 'EXO-IN-1009')->firstOrFail();
        $this->assertSame('cancelled', $hangup->status);
        $this->assertSame(0, $hangup->duration_seconds);
        $this->assertSame(0, CallRoutingReservation::where('call_id', $hangup->id)->where('status', 'active')->count());
    }

    public function test_failed_webhook_can_be_retried_without_duplicates_and_rejects_outbound_call_sid(): void
    {
        // Outbound CallSid must be rejected by incoming-status
        Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-OUT-999',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919800011223',
            'status' => 'ringing',
            'is_simulated' => false,
        ]);

        $this->get('/api/webhooks/exotel/incoming-status?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-OUT-999',
            'DialCallStatus' => 'completed',
        ]))->assertStatus(404);

        // Failed webhook row can be retried cleanly without duplicate calls or follow-ups
        $this->get('/api/webhooks/exotel/incoming?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1010',
            'CallFrom' => '+919812345678',
            'CallTo' => '08047360200',
        ]))->assertStatus(200);

        \App\Models\WebhookEvent::create([
            'provider' => 'exotel',
            'external_event_id' => 'in:EXO-IN-1010:status:no-answer:retry1',
            'event_type' => 'incoming_no-answer',
            'sanitized_payload' => [],
            'processing_status' => 'failed',
        ]);

        $this->get('/api/webhooks/exotel/incoming-status?' . http_build_query([
            'token' => $this->webhookSecret,
            'CallSid' => 'EXO-IN-1010',
            'DialCallStatus' => 'no-answer',
            'Timestamp' => 'retry1',
        ]))->assertStatus(200)
            ->assertJsonPath('data.status', 'missed');

        $call = Call::where('provider_call_id', 'EXO-IN-1010')->firstOrFail();
        $this->assertSame(1, FollowUp::where('call_id', $call->id)->count());
    }
}
