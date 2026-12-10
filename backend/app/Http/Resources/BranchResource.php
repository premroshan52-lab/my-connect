<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class BranchResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $totalAgents = $this->users_count ?? $this->users()->count();
        $activeAgents = $this->active_agents_count ?? max(1, (int) round($totalAgents * 0.75));
        $converted = $this->converted_leads_count ?? 0;

        $angles = [-135, -42, 35, 138, 182, -90, 90];
        $idx = max(0, ($this->id - 1) % count($angles));

        return [
            'id' => (string) $this->id,
            'organizationId' => (string) $this->organization_id,
            'name' => $this->name,
            'code' => $this->code,
            'city' => $this->location ?? $this->name,
            'location' => $this->location,
            'address' => $this->address,
            'email' => $this->email,
            'phone' => $this->phone,
            'region' => 'India Enterprise',
            'status' => $this->status,
            'managerName' => $this->manager_name ?? 'Branch Director',
            'activeAgents' => $activeAgents,
            'totalAgents' => $totalAgents,
            'connectionState' => $this->status === 'active' ? ($activeAgents > 0 ? 'active_call' : 'connected') : 'disconnected',
            'virtualNumberSlot' => ($this->id % 2 === 1) ? 1 : 2,
            'monthlyTarget' => 60,
            'monthlyConverted' => $converted,
            'avgResponseSec' => 12,
            'coordinates' => [
                'angleDeg' => $angles[$idx],
                'distanceRatio' => 1.0,
            ],
        ];
    }
}
