<?php

namespace Tests\Feature;

use App\Jobs\DownloadCallRecordingJob;
use App\Models\AuditLog;
use App\Models\Call;
use App\Models\CallRecording;
use App\Models\Customer;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class RecordingSecurityAndQueueTest extends TestCase
{
    public function test_recording_consent_eligibility_and_disabled_config(): void
    {
        Config::set('telephony.recording_enabled', false);
        Config::set('telephony.recording_consent_required', true);

        $customer = Customer::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'assigned_user_id' => $this->employeeA->id,
            'name' => 'Consent Test Customer',
            'phone' => '+919876500001',
            'consent_status' => 'pending',
        ]);

        // Recording disabled globally -> recording_status = unavailable
        $res1 = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'customer_id' => $customer->id,
            'to_number' => '+919876500001',
        ]);
        $res1->assertStatus(201);
        $this->assertEquals('unavailable', Call::find($res1->json('data.id'))->recording_status);

        // End call so employee can initiate next test call
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/' . $res1->json('data.id') . '/end')->assertStatus(200);

        // Recording enabled globally, but consent missing -> still unavailable
        Config::set('telephony.recording_enabled', true);
        $res2 = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'customer_id' => $customer->id,
            'to_number' => '+919876500001',
        ]);
        $res2->assertStatus(201);
        $this->assertEquals('unavailable', Call::find($res2->json('data.id'))->recording_status);
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/' . $res2->json('data.id') . '/end')->assertStatus(200);

        // General marketing consent_status=granted WITHOUT explicit recording_consent_acknowledged -> unavailable
        $customer->update(['consent_status' => 'granted']);
        $res3 = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'customer_id' => $customer->id,
            'to_number' => '+919876500001',
        ]);
        $res3->assertStatus(201);
        $this->assertEquals('unavailable', Call::find($res3->json('data.id'))->recording_status);
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/' . $res3->json('data.id') . '/end')->assertStatus(200);

        // Explicit recording_consent_acknowledged=true -> pending + consent persisted
        $res4 = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'customer_id' => $customer->id,
            'to_number' => '+919876500001',
            'recording_consent_acknowledged' => true,
            'recording_consent_reference' => 'CONSENT-REF-001',
        ]);
        $res4->assertStatus(201);
        $call4 = Call::find($res4->json('data.id'));
        $this->assertEquals('pending', $call4->recording_status);
        $this->assertTrue($call4->recording_consent_acknowledged);
        $this->assertEquals('CONSENT-REF-001', $call4->recording_consent_reference);
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/' . $call4->id . '/end')->assertStatus(200);

        // Direct dial without CRM customer with explicit consent
        $res5 = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'to_number' => '+919876500099',
            'recording_consent_acknowledged' => true,
        ]);
        $res5->assertStatus(201);
        $this->assertEquals('pending', Call::find($res5->json('data.id'))->recording_status);
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/' . $res5->json('data.id') . '/end')->assertStatus(200);

        // Revoked consent customer is blocked (422)
        $customer->update(['consent_status' => 'revoked']);
        $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'customer_id' => $customer->id,
            'to_number' => '+919876500001',
            'recording_consent_acknowledged' => true,
        ])->assertStatus(422);
    }

    public function test_exotel_recording_webhook_queues_job_and_rejects_unapproved_urls(): void
    {
        Queue::fake();
        Config::set('telephony.recording_enabled', true);
        $secret = 'test-rec-secret';
        $this->telephonyAccount->update([
            'provider' => 'exotel',
            'encrypted_credentials' => ['webhook_secret' => $secret],
        ]);

        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-REC-500',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919800055555',
            'status' => 'connected',
            'recording_status' => 'pending',
            'recording_consent_acknowledged' => true,
            'recording_consent_reference' => 'CONSENT-500',
            'is_simulated' => false,
        ]);

        // Unapproved SSRF URL is rejected
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-REC-500',
            'EventId' => 'evt-rec-bad',
            'Status' => 'completed',
            'RecordingUrl' => 'http://127.0.0.1/internal.mp3',
        ])->assertStatus(200);

        Queue::assertNotPushed(DownloadCallRecordingJob::class);
        $this->assertEquals('failed', $call->fresh()->recording_status);

        // Valid Exotel recording URL queues DownloadCallRecordingJob
        $call->update(['status' => 'connected', 'recording_status' => 'pending']);
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-REC-500',
            'EventId' => 'evt-rec-ok',
            'Status' => 'completed',
            'ConversationDuration' => 55,
            'RecordingSid' => 'REC-SID-500',
            'RecordingUrl' => 'https://recordings.exotel.com/srieshwarecolledgeofenginering1/EXO-REC-500.mp3',
        ])->assertStatus(200);

        Queue::assertPushed(DownloadCallRecordingJob::class, 1);
        $this->assertEquals('processing', $call->fresh()->recording_status);
    }

    public function test_download_job_stores_private_audio_and_enforces_rbac_and_retention(): void
    {
        Storage::fake('local');
        Config::set('telephony.recording_disk', 'local');
        Config::set('telephony.recording_retention_days', 30);

        $fakeMp3 = "ID3\x03\x00\x00\x00\x00\x00\x00" . str_repeat("\xFF\xFB\x90\x00", 50);
        Http::fake([
            'recordings.exotel.com/*' => Http::response($fakeMp3, 200, ['Content-Type' => 'audio/mpeg']),
        ]);

        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-DL-600',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+919800066666',
            'status' => 'completed',
            'duration_seconds' => 60,
            'recording_status' => 'processing',
            'is_simulated' => false,
        ]);

        $recording = CallRecording::create([
            'call_id' => $call->id,
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'provider' => 'exotel',
            'provider_recording_id' => 'REC-600',
            'storage_disk' => 'local',
            'storage_key' => '',
            'duration_seconds' => 60,
            'status' => 'processing',
        ]);

        DownloadCallRecordingJob::dispatchSync(
            $recording->id,
            'https://recordings.exotel.com/srieshwarecolledgeofenginering1/EXO-DL-600.mp3'
        );

        $recording->refresh();
        $this->assertEquals('available', $recording->status);
        $this->assertEquals('audio/mpeg', $recording->mime_type);
        $this->assertNotNull($recording->expires_at);
        Storage::disk('local')->assertExists($recording->storage_key);

        // RBAC enforcement: Unauthenticated 401, Employee 403, Team Leader 403, Branch Admin B 403
        $this->getJson("/api/v1/recordings/{$recording->id}/playback")->assertStatus(401);
        $this->actingAs($this->employeeA)->getJson("/api/v1/recordings/{$recording->id}/playback")->assertStatus(403);
        $this->actingAs($this->teamLeaderA)->getJson("/api/v1/recordings/{$recording->id}/playback")->assertStatus(403);
        $this->actingAs($this->branchAdminB)->getJson("/api/v1/recordings/{$recording->id}/playback")->assertStatus(403);

        // Super Admin & Branch Admin A authorized + direct stream + audit log
        $pb = $this->actingAs($this->superAdmin)->getJson("/api/v1/recordings/{$recording->id}/playback");
        $pb->assertStatus(200);
        $streamPath = $pb->json('data.playback_url');
        $this->assertEquals("/api/v1/recordings/{$recording->id}/stream", $streamPath);

        $this->actingAs($this->superAdmin)->get($streamPath)->assertStatus(200);
        $this->assertTrue(AuditLog::where('action', 'recording.streamed')->where('auditable_id', $recording->id)->exists());

        // Retention expiry deletes private file
        $recording->update(['expires_at' => now()->subMinute()]);
        $this->artisan('myconnect:expire-recordings')->assertExitCode(0);
        $this->assertEquals('expired', $recording->fresh()->status);
        Storage::disk('local')->assertMissing("recordings/{$this->org->id}/{$this->branchA->id}/{$call->id}.mp3");
    }

    public function test_exotel_conversation_duration_priority_disposition_preservation_and_reconcile_job(): void
    {
        Queue::fake();
        Config::set('telephony.recording_enabled', true);
        $secret = 'test-dur-secret';
        $this->telephonyAccount->update([
            'provider' => 'exotel',
            'encrypted_credentials' => [
                'account_sid' => 'test-sid',
                'api_key' => 'test-key',
                'api_token' => 'test-token',
                'webhook_secret' => $secret,
            ],
        ]);

        // Call 320-style fixture: completed earlier with 0s, then terminal webhook brings ConversationDuration=12
        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-320-FIX',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+918838995828',
            'status' => 'completed',
            'started_at' => now()->subSeconds(30),
            'answered_at' => now()->subSeconds(14),
            'ended_at' => now()->subSeconds(2),
            'duration_seconds' => 0,
            'recording_status' => 'pending',
            'recording_consent_acknowledged' => true,
            'recording_consent_reference' => 'CONSENT-320',
            'is_simulated' => false,
        ]);

        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-320-FIX',
            'EventId' => 'evt-320-1',
            'EventType' => 'terminal',
            'Status' => 'completed',
            'ConversationDuration' => 12,
            'Legs' => [
                ['Status' => 'completed', 'OnCallDuration' => 20],
                ['Status' => 'completed', 'OnCallDuration' => 12],
            ],
        ])->assertStatus(200);

        $this->assertEquals(12, $call->fresh()->duration_seconds);

        // Subsequent poll/webhook with missing/0 duration MUST NOT overwrite 12 with 0
        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-320-FIX',
            'EventId' => 'evt-320-2',
            'Status' => 'completed',
            'Duration' => 0,
        ])->assertStatus(200);
        $this->assertEquals(12, $call->fresh()->duration_seconds);

        // Disposition submission MUST NOT reset duration_seconds
        $this->actingAs($this->employeeA)->postJson("/api/v1/calls/{$call->id}/disposition", [
            'outcome' => 'interested',
            'notes' => 'Good call',
        ])->assertStatus(201);
        $this->assertEquals(12, $call->fresh()->duration_seconds);

        Http::fake([
            'api.exotel.com/*/Calls/EXO-320-FIX.json' => Http::response([
                'Call' => [
                    'Sid' => 'EXO-320-FIX',
                    'Status' => 'completed',
                    'Duration' => 25,
                    'RecordingUrl' => 'https://recordings.exotel.com/test-sid/EXO-320-FIX.mp3',
                ],
            ], 200),
            'api.exotel.com/*/Calls/EXO-321-STUCK.json' => Http::response([
                'Call' => [
                    'Sid' => 'EXO-321-STUCK',
                    'Status' => 'no-answer',
                    'Duration' => 52,
                ],
            ], 200),
        ]);

        app()->call([new \App\Jobs\ReconcileExotelCallJob($call->id), 'handle']);
        Queue::assertPushed(DownloadCallRecordingJob::class, 1);
        $this->assertEquals(12, $call->fresh()->duration_seconds);
        $this->assertEquals(25, $call->fresh()->total_duration_seconds);

        // Call 321-style stuck connected call -> Exotel Call Details reports no-answer -> status=no_answer, duration=0, employee released
        \App\Models\EmployeeStatus::updateOrCreate(
            ['user_id' => $this->employeeA->id],
            ['organization_id' => $this->org->id, 'branch_id' => $this->branchA->id, 'status' => 'on_call']
        );
        $stuckCall = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-321-STUCK',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+918838995829',
            'status' => 'connected',
            'started_at' => now()->subSeconds(60),
            'answered_at' => now()->subSeconds(40),
            'is_simulated' => false,
        ]);

        app()->call([new \App\Jobs\ReconcileExotelCallJob($stuckCall->id), 'handle']);
        $this->assertEquals('no_answer', $stuckCall->fresh()->status);
        $this->assertEquals(0, $stuckCall->fresh()->duration_seconds);
        $this->assertEquals(52, $stuckCall->fresh()->total_duration_seconds);
        $this->assertEquals('online', \App\Models\EmployeeStatus::where('user_id', $this->employeeA->id)->value('status'));

        // Legitimate zero-duration no-answer call remains 0
        $missedCall = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-ZERO-1',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+918838995829',
            'status' => 'agent_ringing',
            'started_at' => now()->subSeconds(20),
            'is_simulated' => false,
        ]);

        $this->postJson("/api/webhooks/exotel?token={$secret}", [
            'CallSid' => 'EXO-ZERO-1',
            'EventId' => 'evt-zero-1',
            'Status' => 'no-answer',
            'ConversationDuration' => 0,
        ])->assertStatus(200);
        $this->assertEquals('no_answer', $missedCall->fresh()->status);
        $this->assertEquals(0, $missedCall->fresh()->duration_seconds);
    }

    public function test_authenticated_streaming_range_headers_signature_validation_and_deletion(): void
    {
        Storage::fake('local');
        Config::set('telephony.recording_disk', 'local');

        $fakeMp3 = "ID3\x03\x00\x00\x00\x00\x00\x00" . str_repeat("\xFF\xFB\x90\x00", 100);
        $storageKey = "recordings/{$this->org->id}/{$this->branchA->id}/999.mp3";
        Storage::disk('local')->put($storageKey, $fakeMp3);

        $call = Call::create([
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'user_id' => $this->employeeA->id,
            'provider_call_id' => 'EXO-STREAM-999',
            'direction' => 'outbound',
            'from_number' => '08047360200',
            'to_number' => '+918838995830',
            'status' => 'completed',
            'duration_seconds' => 14,
            'recording_status' => 'available',
            'is_simulated' => false,
        ]);

        $recording = CallRecording::create([
            'call_id' => $call->id,
            'organization_id' => $this->org->id,
            'branch_id' => $this->branchA->id,
            'provider' => 'exotel',
            'provider_recording_id' => 'REC-999',
            'storage_disk' => 'local',
            'storage_key' => $storageKey,
            'duration_seconds' => 14,
            'file_size' => strlen($fakeMp3),
            'mime_type' => 'audio/mpeg',
            'status' => 'available',
            'recorded_at' => now(),
            'expires_at' => now()->addDays(30),
        ]);

        $playbackUrl = "/api/v1/recordings/{$recording->id}/stream";
        $downloadUrl = "/api/v1/recordings/{$recording->id}/download";

        // Unauthenticated request to stream & download MUST fail (401)
        $this->getJson($playbackUrl)->assertStatus(401);
        $this->getJson($downloadUrl)->assertStatus(401);

        // Employee, Team Leader & Cross-branch Admin MUST fail (403)
        $this->actingAs($this->employeeA)->getJson($playbackUrl)->assertStatus(403);
        $this->actingAs($this->employeeA)->getJson($downloadUrl)->assertStatus(403);
        $this->actingAs($this->teamLeaderA)->getJson($playbackUrl)->assertStatus(403);
        $this->actingAs($this->branchAdminB)->getJson($playbackUrl)->assertStatus(403);
        $this->actingAs($this->branchAdminB)->getJson($downloadUrl)->assertStatus(403);

        // Valid authorized Branch Admin A & Super Admin playback -> 200, inline, audio/mpeg, Accept-Ranges, private cache
        $this->actingAs($this->branchAdminA)->get($playbackUrl)->assertStatus(200);
        $res200 = $this->actingAs($this->superAdmin)->get($playbackUrl);
        $res200->assertStatus(200);
        $this->assertStringContainsString('audio/mpeg', (string) $res200->headers->get('Content-Type'));
        $this->assertStringContainsString('inline', (string) $res200->headers->get('Content-Disposition'));
        $this->assertEquals('bytes', $res200->headers->get('Accept-Ranges'));
        $this->assertStringContainsString('no-store', (string) $res200->headers->get('Cache-Control'));

        // HTTP Range -> 206 Partial Content
        $res206 = $this->actingAs($this->superAdmin)->get($playbackUrl, ['Range' => 'bytes=0-49']);
        $res206->assertStatus(206);
        $this->assertStringStartsWith('bytes 0-49/', (string) $res206->headers->get('Content-Range'));

        // Out-of-bounds Range -> 416
        $this->actingAs($this->superAdmin)->get($playbackUrl, ['Range' => 'bytes=999999-'])->assertStatus(416);

        // Direct Download -> 200, attachment, exact bytes
        $resDl = $this->actingAs($this->superAdmin)->get($downloadUrl);
        $resDl->assertStatus(200);
        $this->assertStringContainsString('attachment', (string) $resDl->headers->get('Content-Disposition'));
        $this->assertStringContainsString('audio/mpeg', (string) $resDl->headers->get('Content-Type'));

        // Missing file -> 404
        Storage::disk('local')->delete($storageKey);
        $this->actingAs($this->superAdmin)->get($playbackUrl)->assertStatus(404);

        // Deleted recording -> 404
        $this->actingAs($this->superAdmin)->deleteJson("/api/v1/recordings/{$recording->id}")->assertStatus(200);
        $this->actingAs($this->superAdmin)->get($playbackUrl)->assertStatus(404);
    }
}
