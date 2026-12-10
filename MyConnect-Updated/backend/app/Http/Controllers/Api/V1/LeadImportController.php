<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ImportJob;
use App\Services\CRM\LeadImportService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LeadImportController extends Controller
{
    public function __construct(private readonly LeadImportService $importer) {}

    public function preview(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('leads.import'), 403, 'You are not authorized to import leads.');

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx,xls', 'max:10240'],
            'branch_id' => ['sometimes', 'integer', 'exists:branches,id'],
        ]);

        $result = $this->importer->preview(
            $actor,
            $request->file('file'),
            isset($validated['branch_id']) ? (int) $validated['branch_id'] : null,
        );

        return ApiResponse::success($result, 'Import preview ready');
    }

    public function confirm(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('leads.import'), 403, 'You are not authorized to import leads.');

        $validated = $request->validate([
            'storage_key' => ['required', 'string'],
            'filename' => ['required', 'string', 'max:255'],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'column_mapping' => ['sometimes', 'array'],
            'sync' => ['sometimes', 'boolean'],
        ]);

        $job = $this->importer->confirm(
            $actor,
            $validated['storage_key'],
            $validated['filename'],
            (int) $validated['branch_id'],
            $validated['column_mapping'] ?? [],
            (bool) ($validated['sync'] ?? false),
        );

        return ApiResponse::success($job, 'Lead import queued', 202);
    }

    public function show(Request $request, ImportJob $importJob): JsonResponse
    {
        $actor = $request->user();
        abort_if($importJob->organization_id !== $actor->organization_id, 403, 'Access denied');
        abort_if(! $actor->isSuperAdmin() && $importJob->branch_id !== $actor->branch_id, 403, 'Branch isolation violation');

        return ApiResponse::success($importJob);
    }

    public function errors(Request $request, ImportJob $importJob): StreamedResponse|JsonResponse
    {
        $actor = $request->user();
        abort_if($importJob->organization_id !== $actor->organization_id, 403, 'Access denied');
        abort_if(! $actor->isSuperAdmin() && $importJob->branch_id !== $actor->branch_id, 403, 'Branch isolation violation');

        if (! $importJob->error_report_key || ! Storage::disk('local')->exists($importJob->error_report_key)) {
            return ApiResponse::success(['has_errors' => false], 'No failed rows for this import');
        }

        return Storage::disk('local')->download(
            $importJob->error_report_key,
            "import-{$importJob->id}-errors.csv",
            ['Content-Type' => 'text/csv']
        );
    }
}
