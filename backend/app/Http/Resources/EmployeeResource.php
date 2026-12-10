<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EmployeeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'employeeCode' => $this->employee_code,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->primaryRole(),
            'branchId' => (string) $this->branch_id,
            'departmentId' => $this->department_id ? (string) $this->department_id : null,
            'teamId' => $this->teams->first()?->id ? (string) $this->teams->first()->id : '',
            'extension' => $this->extension?->extension_number ?? '000',
            'accountStatus' => $this->status,
            'status' => $this->presenceStatus?->status ?? 'offline',
            'callsToday' => $this->calls_today_count ?? 0,
            'conversionsMonth' => $this->conversions_month_count ?? 0,
            'avgHandleSec' => (int) ($this->avg_handle_sec ?? 185),
        ];
    }
}
