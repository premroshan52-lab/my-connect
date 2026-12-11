<?php

namespace App\Console\Commands;

use App\Enums\CallStatus;
use App\Events\EmployeeStatusUpdated;
use App\Models\Call;
use App\Models\EmployeeStatus;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Redis;

class ExpireStalePresenceCommand extends Command
{
    protected $signature = 'myconnect:expire-stale-presence';

    protected $description = 'Mark employees whose Redis heartbeat TTL expired as offline and clear orphaned on_call states.';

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

        // Prevent employees from staying permanently on_call if a provider webhook was missed
        $onCallRecords = EmployeeStatus::where('status', 'on_call')->get();
        foreach ($onCallRecords as $record) {
            $hasActiveCall = Call::where('user_id', $record->user_id)
                ->whereIn('status', CallStatus::activeValues())
                ->where('started_at', '>=', now()->subHours(2))
                ->exists();

            if (! $hasActiveCall) {
                $nextStatus = 'offline';
                try {
                    if (Redis::exists("presence:user:{$record->user_id}")) {
                        $nextStatus = 'online';
                    }
                } catch (\Throwable) {
                }
                $record->update(['status' => $nextStatus, 'current_call_id' => null]);
                event(new EmployeeStatusUpdated(
                    $record->organization_id,
                    $record->branch_id,
                    $record->user_id,
                    $nextStatus,
                    null
                ));
            }
        }

        return self::SUCCESS;
    }
}
