<?php

namespace App\Console\Commands;

use App\Events\FollowUpReminder;
use App\Models\FollowUp;
use App\Notifications\SystemAlertNotification;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class SendDueFollowUpRemindersCommand extends Command
{
    protected $signature = 'myconnect:send-followup-reminders';

    protected $description = 'Mark overdue follow-ups and dispatch reminder notifications idempotently.';

    public function handle(): int
    {
        // Mark past-due pending follow-ups as overdue
        FollowUp::where('status', 'pending')
            ->where('scheduled_at', '<', now())
            ->update(['status' => 'overdue']);

        // Send reminders for follow-ups due within the next 30 minutes (once per follow-up)
        $dueSoon = FollowUp::whereIn('status', ['pending', 'overdue'])
            ->where('scheduled_at', '<=', now()->addMinutes(30))
            ->with('assignedUser')
            ->get();

        foreach ($dueSoon as $fu) {
            $cacheKey = "followup:reminded:{$fu->id}";
            if (! Cache::add($cacheKey, true, now()->addHours(12))) {
                continue;
            }

            if ($fu->assignedUser) {
                $fu->assignedUser->notify(new SystemAlertNotification(
                    kind: 'follow_up',
                    title: $fu->status === 'overdue' ? 'Overdue Follow-up' : 'Follow-up Due Soon',
                    message: "{$fu->title} scheduled at {$fu->scheduled_at->toIso8601String()}",
                    actionRoute: 'followups',
                    branchId: $fu->branch_id,
                ));

                event(new FollowUpReminder(
                    $fu->assigned_user_id,
                    $fu->id,
                    $fu->title,
                    $fu->scheduled_at->toIso8601String(),
                ));
            }
        }

        return self::SUCCESS;
    }
}
