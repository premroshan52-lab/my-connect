<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CallResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $actor = $request->user();
        $canSeeRecordings = $actor
            && ! $actor->isEmployee()
            && ! $actor->isTeamLeader()
            && $actor->hasPermissionTo('recordings.view');

        return [
            'id' => (string) $this->id,
            'callRef' => $this->provider_call_id ?? ('MC-' . $this->id),
            'leadId' => $this->lead_id ? (string) $this->lead_id : null,
            'customerId' => $this->customer_id ? (string) $this->customer_id : null,
            'customerName' => $this->customer?->name ?? $this->to_number,
            'phone' => $this->direction === 'inbound' ? $this->from_number : $this->to_number,
            'direction' => $this->direction,
            'status' => $this->status,
            'branchId' => (string) $this->branch_id,
            'branchName' => $this->branch?->name ?? 'Unassigned',
            'agentId' => $this->user_id ? (string) $this->user_id : '',
            'agentName' => $this->user?->name ?? 'Unassigned',
            'extension' => $this->extension?->extension_number ?? '000',
            'virtualSlot' => $this->direction === 'inbound' ? 1 : 2,
            'durationSec' => $this->duration_seconds,
            'outcome' => $this->disposition?->outcome,
            'dispositionPending' => $this->status === 'completed' && ! $this->disposition,
            'dispositionStatus' => $this->disposition
                ? 'completed'
                : ($this->status === 'completed' ? 'pending' : 'not_required'),
            'startedAt' => ($this->started_at ?? $this->created_at)?->toIso8601String(),
            'answeredAt' => $this->answered_at?->toIso8601String(),
            'endedAt' => $this->ended_at?->toIso8601String(),
            'failureReason' => $this->failure_reason,
            'notes' => $this->disposition?->notes ?? '',
            'isSimulated' => (bool) $this->is_simulated,
            // Defense-in-depth: never expose recording presence, URLs, or IDs to employees/team leaders
            'hasRecording' => $canSeeRecordings && $this->recording !== null && $this->recording->status === 'available',
            'recordingId' => $canSeeRecordings && $this->recording ? (string) $this->recording->id : null,
            'recordingStatus' => $canSeeRecordings ? ($this->recording?->status ?? $this->recording_status ?? 'unavailable') : null,
            'recordingDurationSec' => $canSeeRecordings ? $this->recording?->duration_seconds : null,
        ];
    }
}
