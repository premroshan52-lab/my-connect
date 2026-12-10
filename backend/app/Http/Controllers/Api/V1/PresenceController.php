<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\EmployeeStatusUpdated;
use App\Http\Controllers\Controller;
use App\Models\EmployeeStatus;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redis;

class PresenceController extends Controller
{
    public function update(Request $request): JsonResponse
    {
        $actor = $request->user();
        $validated = $request->validate([
            'status' => ['required', 'in:online,available,busy,away,offline'],
        ]);

        $normalized = $validated['status'] === 'available' ? 'online' : $validated['status'];

        $presence = EmployeeStatus::updateOrCreate(
            ['user_id' => $actor->id],
            [
                'organization_id' => $actor->organization_id,
                'branch_id' => $actor->branch_id,
                'status' => $normalized,
            ]
        );

        try {
            if ($normalized === 'offline') {
                Redis::del("presence:user:{$actor->id}");
            } else {
                Redis::setex("presence:user:{$actor->id}", 90, $normalized);
            }
        } catch (\Throwable) {
            // Redis fallback handled by DB state
        }

        event(new EmployeeStatusUpdated(
            $actor->organization_id,
            $actor->branch_id,
            $actor->id,
            $normalized,
            $presence->current_call_id
        ));

        return ApiResponse::success($presence, 'Availability updated');
    }

    public function heartbeat(Request $request): JsonResponse
    {
        $actor = $request->user();
        $presence = EmployeeStatus::firstOrCreate(
            ['user_id' => $actor->id],
            [
                'organization_id' => $actor->organization_id,
                'branch_id' => $actor->branch_id,
                'status' => 'online',
            ]
        );

        try {
            Redis::setex("presence:user:{$actor->id}", 90, $presence->status);
        } catch (\Throwable) {
            // ignore in array/no-redis test driver
        }

        if ($presence->status === 'offline') {
            $presence->update(['status' => 'online']);
        }

        return ApiResponse::success([
            'status' => $presence->status,
            'ttl_seconds' => 90,
        ]);
    }
}
