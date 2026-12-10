<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class FollowUpResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'leadId' => $this->lead_id ? (string) $this->lead_id : '',
            'customerId' => (string) $this->customer_id,
            'callId' => $this->call_id ? (string) $this->call_id : null,
            'customerName' => $this->customer?->name ?? $this->title,
            'company' => $this->customer?->company ?? '',
            'phone' => $this->customer?->phone ?? '',
            'branchId' => (string) $this->branch_id,
            'assignedToId' => (string) $this->assigned_user_id,
            'assignedToName' => $this->assignedUser?->name,
            'title' => $this->title,
            'scheduledFor' => $this->scheduled_at?->toIso8601String(),
            'status' => $this->status,
            'priority' => $this->priority,
            'note' => $this->notes ?? '',
            'completedAt' => $this->completed_at?->toIso8601String(),
        ];
    }
}
