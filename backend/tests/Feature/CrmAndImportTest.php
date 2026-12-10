<?php

namespace Tests\Feature;

use App\Models\ImportJob;
use Illuminate\Http\UploadedFile;
use Tests\TestCase;

class CrmAndImportTest extends TestCase
{
    public function test_lead_creation_assignment_status_transition_and_conversion(): void
    {
        $createRes = $this->actingAs($this->branchAdminA)->postJson('/api/v1/leads', [
            'name' => 'Kiran Verma',
            'phone' => '+91-98111-22334',
            'company' => 'Verma Logistics',
            'estimated_value' => 75000,
            'priority' => 'high',
            'assigned_user_id' => $this->employeeA->id,
        ]);

        $createRes->assertStatus(201)->assertJsonPath('data.status', 'new');
        $leadId = $createRes->json('data.id');

        // Reassign to team leader in same branch
        $this->actingAs($this->branchAdminA)
            ->postJson("/api/v1/leads/{$leadId}/assign", [
                'assigned_user_id' => $this->teamLeaderA->id,
                'reason' => 'Enterprise escalation',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.assignedToId', (string) $this->teamLeaderA->id);

        // Valid transition to converted
        $this->actingAs($this->teamLeaderA)
            ->patchJson("/api/v1/leads/{$leadId}/status", ['status' => 'converted'])
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'converted');
    }

    public function test_csv_import_preview_duplicate_detection_and_confirm(): void
    {
        $csvContent = "name,phone,email,company,estimated_value\n"
            . "Riya Kapoor,+91-98765-43210,riya@kapoor.test,Kapoor Systems,55000\n"
            . "=CMD|'/C calc'!A0,invalid-phone,bad@test.com,Bad Row,1000\n";

        $file = UploadedFile::fake()->createWithContent('leads.csv', $csvContent);

        $preview = $this->actingAs($this->branchAdminA)
            ->postJson('/api/v1/leads/import/preview', [
                'file' => $file,
                'branch_id' => $this->branchA->id,
            ]);

        $preview->assertStatus(200)
            ->assertJsonPath('data.total_rows', 2)
            ->assertJsonPath('data.sample_invalid_count', 1);

        $confirm = $this->actingAs($this->branchAdminA)
            ->postJson('/api/v1/leads/import/confirm', [
                'storage_key' => $preview->json('data.storage_key'),
                'filename' => 'leads.csv',
                'branch_id' => $this->branchA->id,
                'sync' => true,
            ]);

        $confirm->assertStatus(202)
            ->assertJsonPath('data.created_rows', 1)
            ->assertJsonPath('data.failed_rows', 1);

        $jobId = $confirm->json('data.id');
        $errDownload = $this->actingAs($this->branchAdminA)->get("/api/v1/imports/{$jobId}/errors");
        $errDownload->assertStatus(200);
        $this->assertTrue(ImportJob::find($jobId)?->status === 'completed');
    }
}
