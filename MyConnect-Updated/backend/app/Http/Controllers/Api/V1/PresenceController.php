<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\EmployeeStatusUpdated;
use App\Http\Controllers\Controller;
use App\Models\EmployeeStatus;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PresenceController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $actor = $request->user();
        $validated = $request->validate([
            'status' => ['required', 'in:online,away,offline'],
        ]);

        $presence = EmployeeStatus::updateOrCreate(
            ['user_id' => $actor->id],
            [
                'organization_id' => $actor->organization_id,
                'branch_id' => $actor->branch_id,
                'status' => $validated['status'],
            ]
        );

        event(new EmployeeStatusUpdated($actor->organization_id, $actor->branch_id, $actor->id, $validated['status'], $presence->current_call_id));

        return ApiResponse::success($presence, 'Availability updated');
    }
}
