<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\FollowUpResource;
use App\Models\FollowUp;
use App\Services\Analytics\DashboardAnalyticsService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(private readonly DashboardAnalyticsService $analytics) {}

    public function overview(Request $request): JsonResponse
    {
        return ApiResponse::success(
            $this->analytics->overview($request->user(), $request->only(['range', 'from', 'to', 'branch_id']))
        );
    }

    public function callTrends(Request $request): JsonResponse
    {
        return ApiResponse::success(
            $this->analytics->callTrends($request->user(), $request->only(['range', 'from', 'to', 'branch_id']))
        );
    }

    public function conversion(Request $request): JsonResponse
    {
        return ApiResponse::success(
            $this->analytics->conversionFunnel($request->user(), $request->only(['branch_id']))
        );
    }

    public function branchPerformance(Request $request): JsonResponse
    {
        return ApiResponse::success($this->analytics->branchPerformance($request->user()));
    }

    public function employeePerformance(Request $request): JsonResponse
    {
        return ApiResponse::success(
            $this->analytics->employeePerformance($request->user(), $request->only(['branch_id']))
        );
    }

    public function liveConnections(Request $request): JsonResponse
    {
        return ApiResponse::success($this->analytics->liveConnections($request->user()));
    }

    public function recentActivity(Request $request): JsonResponse
    {
        return ApiResponse::success($this->analytics->recentActivity($request->user()));
    }

    public function upcomingFollowUps(Request $request): JsonResponse
    {
        $items = FollowUp::forActor($request->user())
            ->whereIn('status', ['pending', 'overdue'])
            ->with(['customer', 'assignedUser'])
            ->orderBy('scheduled_at')
            ->limit(10)
            ->get();

        return ApiResponse::success(FollowUpResource::collection($items));
    }
}
