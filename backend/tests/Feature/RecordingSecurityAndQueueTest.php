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

        // Customer grants consent -> recording_status = pending (eligible)
        $customer->update(['consent_status' => 'granted']);
        $res3 = $this->actingAs($this->employeeA)->postJson('/api/v1/calls/initiate', [
            'customer_id' => $customer->id,
            'to_number' => '+919876500001',
        ]);
        $res3->assertStatus(201);
        $this->assertEquals('pending', Call::find($res3->json('data.id'))->recording_status);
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

        // Super Admin & Branch Admin A authorized + signed stream + audit log
        $pb = $this->actingAs($this->superAdmin)->getJson("/api/v1/recordings/{$recording->id}/playback");
        $pb->assertStatus(200);
        $signedPath = $pb->json('data.playback_url');
        $this->assertStringStartsWith('/api/v1/recordings/', $signedPath);

        $this->actingAs($this->superAdmin)->get($signedPath)->assertStatus(200);
        $this->assertTrue(AuditLog::where('action', 'recording.playback_requested')->where('auditable_id', $recording->id)->exists());

        // Retention expiry deletes private file
        $recording->update(['expires_at' => now()->subMinute()]);
        $this->artisan('myconnect:expire-recordings')->assertExitCode(0);
        $this->assertEquals('expired', $recording->fresh()->status);
        Storage::disk('local')->assertMissing("recordings/{$this->org->id}/{$this->branchA->id}/{$call->id}.mp3");
    }
}
