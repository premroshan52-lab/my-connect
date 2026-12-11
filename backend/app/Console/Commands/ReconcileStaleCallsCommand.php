<?php

namespace App\Console\Commands;

use App\Enums\CallStatus;
use App\Jobs\ReconcileExotelCallJob;
use App\Models\Call;
use Illuminate\Console\Command;

class ReconcileStaleCallsCommand extends Command
{
    protected $signature = 'myconnect:reconcile-stale-calls {--call= : Reconcile a specific call ID immediately} {--dry-run : Preview stale calls without calling provider}';

    protected $description = 'Safely reconcile stale active Exotel calls (e.g. missed webhooks) using provider Call Details API.';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $specificId = $this->option('call') ? (int) $this->option('call') : null;

        $query = Call::where('is_simulated', false)
            ->whereNotNull('provider_call_id');

        if ($specificId) {
            $query->where('id', $specificId);
        } else {
            $query->whereIn('status', CallStatus::activeValues())
                ->where('started_at', '<=', now()->subMinutes(2));
        }

        $calls = $query->get();

        if ($calls->isEmpty()) {
            $this->info('No stale active calls found.');
            return self::SUCCESS;
        }

        foreach ($calls as $call) {
            if ($dryRun) {
                $this->line("[DRY-RUN] Call #{$call->id} ({$call->provider_call_id}) status={$call->status}");
                continue;
            }

            app()->call([new ReconcileExotelCallJob($call->id), 'handle']);
            $fresh = $call->fresh();
            $this->info("[RECONCILED] Call #{$fresh->id}: status={$fresh->status}, duration_seconds={$fresh->duration_seconds}, total_duration_seconds={$fresh->total_duration_seconds}");
        }

        return self::SUCCESS;
    }
}
