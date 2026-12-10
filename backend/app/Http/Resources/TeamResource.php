<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TeamResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'organizationId' => (string) $this->organization_id,
            'branchId' => (string) $this->branch_id,
            'departmentId' => $this->department_id ? (string) $this->department_id : null,
            'leaderId' => $this->leader_id ? (string) $this->leader_id : null,
            'leaderName' => $this->leader?->name,
            'name' => $this->name,
            'focusArea' => $this->description ?? 'Enterprise Telecalling',
            'description' => $this->description,
            'memberCount' => $this->members_count ?? $this->members()->count(),
            'targetConversions' => $this->target,
            'currentConversions' => $this->converted_leads_count ?? 0,
            'status' => $this->status,
        ];
    }
}
