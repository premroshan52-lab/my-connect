<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'organizationId' => (string) $this->organization_id,
            'branchId' => (string) $this->branch_id,
            'assignedUserId' => $this->assigned_user_id ? (string) $this->assigned_user_id : null,
            'assignedUserName' => $this->assignedUser?->name,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'company' => $this->company,
            'source' => $this->source,
            'status' => $this->status,
            'consentStatus' => $this->consent_status,
            'doNotCall' => (bool) $this->do_not_call,
            'lastContactedAt' => $this->last_contacted_at?->toIso8601String(),
            'createdAt' => $this->created_at?->toIso8601String(),
        ];
    }
}
