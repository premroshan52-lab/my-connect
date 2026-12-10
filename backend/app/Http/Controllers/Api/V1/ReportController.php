<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessReportExportJob;
use App\Models\Call;
use App\Models\FollowUp;
use App\Models\ReportExport;
use App\Services\Analytics\DashboardAnalyticsService;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(
        private readonly DashboardAnalyticsService $analytics,
        private readonly AuditService $audit,
    ) {}

    public function calls(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('analytics.view'), 403, 'Access denied');

        $rows = Call::forActor($actor)
            ->with(['customer:id,name', 'user:id,name', 'disposition:id,call_id,outcome'])
            ->latest('started_at')
            ->limit(200)
            ->get();

        return ApiResponse::success($rows);
    }

    public function employees(Request $request): JsonResponse
    {
        abort_if(! $request->user()->hasPermissionTo('analytics.view'), 403, 'Access denied');

        return ApiResponse::success($this->analytics->employeePerformance($request->user(), $request->only(['branch_id'])));
    }

    public function branches(Request $request): JsonResponse
    {
        abort_if(! $request->user()->hasPermissionTo('analytics.view'), 403, 'Access denied');

        return ApiResponse::success($this->analytics->branchPerformance($request->user()));
    }

    public function teams(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('analytics.view'), 403, 'Access denied');

        $query = \App\Models\Team::where('organization_id', $actor->organization_id)
            ->withCount(['members', 'leads']);
        if (! $actor->isSuperAdmin()) {
            $query->where('branch_id', $actor->branch_id);
        }

        return ApiResponse::success($query->get());
    }

    public function conversions(Request $request): JsonResponse
    {
        abort_if(! $request->user()->hasPermissionTo('analytics.view'), 403, 'Access denied');

        return ApiResponse::success($this->analytics->conversionFunnel($request->user(), $request->only(['branch_id'])));
    }

    public function followUps(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('analytics.view'), 403, 'Access denied');

        $rows = FollowUp::forActor($actor)->with(['customer:id,name', 'assignedUser:id,name'])->latest('scheduled_at')->limit(200)->get();

        return ApiResponse::success($rows);
    }

    public function export(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('reports.export'), 403, 'Access denied');

        $validated = $request->validate([
            'report_type' => ['required', 'in:calls,employees,branches,teams,conversions,follow_ups'],
            'format' => ['required', 'in:xlsx,csv,pdf'],
            'filters' => ['sometimes', 'array'],
            'sync' => ['sometimes', 'boolean'],
        ]);

        $export = ReportExport::create([
            'organization_id' => $actor->organization_id,
            'branch_id' => $actor->isSuperAdmin() ? null : $actor->branch_id,
            'user_id' => $actor->id,
            'report_type' => $validated['report_type'],
            'format' => $validated['format'],
            'status' => 'pending',
            'filters' => $validated['filters'] ?? [],
        ]);

        if ((bool) ($validated['sync'] ?? false) || config('queue.default') === 'sync') {
            ProcessReportExportJob::dispatchSync($export->id);
        } else {
            ProcessReportExportJob::dispatch($export->id);
        }

        $export->refresh();
        $this->audit->log($actor, 'report.exported', $export, $validated, $request);

        $downloadUrl = $export->status === 'completed'
            ? URL::temporarySignedRoute('reports.download', now()->addMinutes(15), ['export' => $export->id])
            : null;

        return ApiResponse::success([
            'export' => $export,
            'download_url' => $downloadUrl,
        ], 'Report export initialized', 202);
    }

    public function showExport(Request $request, ReportExport $export): JsonResponse
    {
        $actor = $request->user();
        abort_if($export->organization_id !== $actor->organization_id, 403, 'Access denied');
        abort_if(! $actor->isSuperAdmin() && $export->branch_id !== $actor->branch_id, 403, 'Branch isolation violation');

        $downloadUrl = $export->status === 'completed'
            ? URL::temporarySignedRoute('reports.download', now()->addMinutes(15), ['export' => $export->id])
            : null;

        return ApiResponse::success([
            'export' => $export,
            'download_url' => $downloadUrl,
        ]);
    }

    public function downloadExport(Request $request, ReportExport $export): StreamedResponse
    {
        abort_unless($request->hasValidSignature(), 403, 'Invalid or expired export link.');
        abort_unless($export->storage_key && Storage::disk('local')->exists($export->storage_key), 404, 'Export file not found.');

        return Storage::disk('local')->download(
            $export->storage_key,
            "myconnect-{$export->report_type}-{$export->id}.{$export->format}"
        );
    }
}
