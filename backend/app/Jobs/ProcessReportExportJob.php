<?php

namespace App\Jobs;

use App\Exports\GenericArrayExport;
use App\Models\Call;
use App\Models\FollowUp;
use App\Models\Lead;
use App\Models\ReportExport;
use App\Models\User;
use App\Notifications\SystemAlertNotification;
use App\Services\Analytics\DashboardAnalyticsService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Maatwebsite\Excel\Facades\Excel;

class ProcessReportExportJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(public readonly int $exportId) {}

    public function handle(DashboardAnalyticsService $analytics): void
    {
        $export = ReportExport::find($this->exportId);
        if (! $export) {
            return;
        }

        $actor = User::find($export->user_id);
        if (! $actor) {
            return;
        }

        $export->update(['status' => 'processing']);

        [$headings, $rows, $title] = match ($export->report_type) {
            'branches' => [
                ['Branch ID', 'Name', 'Code', 'Users', 'Calls', 'Leads', 'Converted', 'Conversion %'],
                array_map(fn ($b) => array_values($b), $analytics->branchPerformance($actor)),
                'Branch Performance Report',
            ],
            'employees' => [
                ['Employee ID', 'Name', 'Extension', 'Status', 'Calls', 'Converted Leads'],
                array_map(fn ($e) => array_values($e), $analytics->employeePerformance($actor)),
                'Employee Productivity Report',
            ],
            'follow_ups' => [
                ['ID', 'Title', 'Status', 'Priority', 'Scheduled At'],
                FollowUp::forActor($actor)->limit(500)->get()->map(fn ($f) => [
                    $f->id, $f->title, $f->status, $f->priority, $f->scheduled_at?->toIso8601String(),
                ])->toArray(),
                'Follow-Ups Report',
            ],
            'conversions' => [
                ['ID', 'Title', 'Status', 'Priority', 'Value', 'Source'],
                Lead::forActor($actor)->limit(500)->get()->map(fn ($l) => [
                    $l->id, $l->title, $l->status, $l->priority, $l->estimated_value, $l->source,
                ])->toArray(),
                'Lead Conversion Report',
            ],
            default => [
                ['Call ID', 'Direction', 'Status', 'From', 'To', 'Duration (s)', 'Simulated'],
                Call::forActor($actor)->limit(500)->get()->map(fn ($c) => [
                    $c->id, $c->direction, $c->status, $c->from_number, $c->to_number, $c->duration_seconds, $c->is_simulated ? 'Yes' : 'No',
                ])->toArray(),
                'Call Activity Report',
            ],
        };

        $ext = $export->format;
        $key = "exports/report-{$export->id}-{$export->report_type}.{$ext}";

        if ($ext === 'pdf') {
            $pdf = Pdf::loadView('reports.pdf', [
                'title' => $title,
                'generatedAt' => now()->toIso8601String(),
                'headings' => $headings,
                'rows' => $rows,
            ]);
            Storage::disk('local')->put($key, $pdf->output());
        } else {
            $writerType = $ext === 'csv' ? \Maatwebsite\Excel\Excel::CSV : \Maatwebsite\Excel\Excel::XLSX;
            Excel::store(new GenericArrayExport($headings, $rows), $key, 'local', $writerType);
        }

        $export->update([
            'status' => 'completed',
            'storage_key' => $key,
            'completed_at' => now(),
        ]);

        $actor->notify(new SystemAlertNotification(
            kind: 'success',
            title: 'Report Export Ready',
            message: "Your {$export->report_type} ({$ext}) export is ready for download.",
            actionRoute: 'analytics',
            branchId: $actor->branch_id,
        ));
    }
}
