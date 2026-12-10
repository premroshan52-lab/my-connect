<?php

namespace App\Jobs;

use App\Models\ImportJob;
use App\Services\CRM\LeadImportService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ProcessLeadImportJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public readonly int $importJobId) {}

    public function handle(LeadImportService $service): void
    {
        $job = ImportJob::find($this->importJobId);
        if (! $job) {
            return;
        }

        $service->processImportJob($job);
    }
}
