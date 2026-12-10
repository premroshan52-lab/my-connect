<?php

namespace App\Console\Commands;

use App\Events\EmployeeStatusUpdated;
use App\Models\EmployeeStatus;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Redis;

class ExpireStalePresenceCommand extends Command
{
    protected $signature = 'myconnect:expire-stale-presence';

    protected $description = 'Mark employees whose Redis heartbeat TTL expired as offline (when not in an active call).';

    public function handle(): int
    {
        $activeRecords = EmployeeStatus::whereIn('status', ['online', 'busy', 'away'])->get();

        foreach ($activeRecords as $record) {
            try {
                $alive = Redis::exists("presence:user:{$record->user_id}");
                if (! $alive && $record->updated_at->lt(now()->subMinutes(2))) {
                    $record->update(['status' => 'offline']);
                    event(new EmployeeStatusUpdated(
                        $record->organization_id,
                        $record->branch_id,
                        $record->user_id,
                        'offline',
                        null
                    ));
                }
            } catch (\Throwable) {
                // Skip if Redis unavailable
            }
        }

        return self::SUCCESS;
    }
}
