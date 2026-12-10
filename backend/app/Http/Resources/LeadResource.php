<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class LeadResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $timeline = $this->whenLoaded('activities', function () {
            return $this->activities->map(fn ($act) => [
                'id' => (string) $act->id,
                'type' => match ($act->activity_type) {
                    'call' => 'call',
                    'status_changed' => 'stage_change',
                    'assigned', 'reassigned' => 'assignment',
                    'imported' => 'import',
                    'follow_up' => 'follow_up',
                    default => 'note',
                },
                'title' => ucwords(str_replace('_', ' ', $act->activity_type)),
                'description' => $act->description,
                'actorName' => $act->user?->name ?? 'System',
                'timestamp' => $act->created_at?->toIso8601String(),
                'outcome' => $act->metadata['outcome'] ?? null,
                'durationSec' => $act->metadata['duration_seconds'] ?? null,
            ])->values();
        }, []);

        return [
            'id' => (string) $this->id,
            'customerId' => (string) $this->customer_id,
            'name' => $this->customer?->name ?? $this->title,
            'title' => $this->title,
            'company' => $this->customer?->company ?? '',
            'phone' => $this->customer?->phone ?? '',
            'email' => $this->customer?->email ?? '',
            'branchId' => (string) $this->branch_id,
            'teamId' => $this->team_id ? (string) $this->team_id : null,
            'assignedToId' => $this->assigned_user_id ? (string) $this->assigned_user_id : '',
            'assignedToName' => $this->assignedUser?->name,
            'stage' => $this->status,
            'status' => $this->status,
            'source' => $this->source,
            'value' => (float) $this->estimated_value,
            'currency' => $this->currency,
            'probability' => $this->probability,
            'priority' => $this->priority,
            'lastContactedAt' => ($this->customer?->last_contacted_at ?? $this->updated_at)?->toIso8601String(),
            'nextFollowUpAt' => $this->next_follow_up_at?->toIso8601String(),
            'convertedAt' => $this->converted_at?->toIso8601String(),
            'lostReason' => $this->lost_reason,
            'notes' => $this->customer?->notes?->first()?->note ?? '',
            'tags' => [$this->source, ucfirst($this->priority)],
            'timeline' => $timeline,
        ];
    }
}
