<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ExtensionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'organizationId' => (string) $this->organization_id,
            'userId' => (string) $this->user_id,
            'userName' => $this->user?->name,
            'branchId' => $this->user?->branch_id ? (string) $this->user->branch_id : null,
            'extensionNumber' => $this->extension_number,
            'sipReference' => $this->sip_reference,
            'status' => $this->status,
        ];
    }
}
