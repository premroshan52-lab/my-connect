<?php

namespace App\Console\Commands;

use App\Models\Call;
use App\Models\WebhookEvent;
use Illuminate\Console\Command;

class RepairCallDurationsCommand extends Command
{
    protected $signature = 'myconnect:repair-call-durations {--dry-run : Preview repairs without modifying MySQL} {--org= : Restrict to a specific organization ID}';

    protected $description = 'Repair missing or zero call durations from verified Exotel terminal webhook ConversationDuration payloads.';

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $orgId = $this->option('org') ? (int) $this->option('org') : null;

        $events = WebhookEvent::where('provider', 'exotel')
            ->where('processing_status', 'processed')
            ->orderBy('id')
            ->get();

        $repaired = 0;

        foreach ($events as $event) {
            $payload = $event->sanitized_payload;
            if (! is_array($payload)) {
                continue;
            }

            if (! isset($payload['ConversationDuration']) || ! is_numeric($payload['ConversationDuration'])) {
                continue;
            }

            $authoritativeDuration = max(0, (int) $payload['ConversationDuration']);
            if ($authoritativeDuration <= 0) {
                continue;
            }

            $call = null;
            if (! empty($payload['CustomField']) && is_numeric($payload['CustomField'])) {
                $call = Call::find((int) $payload['CustomField']);
            }
            if (! $call && ! empty($payload['CallSid'])) {
                $call = Call::where('provider_call_id', (string) $payload['CallSid'])->first();
            }

            if (! $call) {
                continue;
            }

            if ($orgId && $call->organization_id !== $orgId) {
                continue;
            }

            if ($call->duration_seconds !== $authoritativeDuration && $call->duration_seconds === 0) {
                $repaired++;
                $prefix = $dryRun ? '[DRY-RUN]' : '[REPAIRED]';
                $this->line("{$prefix} Call #{$call->id} ({$call->provider_call_id}): {$call->duration_seconds}s -> {$authoritativeDuration}s");

                if (! $dryRun) {
                    $call->update(['duration_seconds' => $authoritativeDuration]);
                }
            }
        }

        $this->info(($dryRun ? 'Dry-run complete. Candidates found: ' : 'Repair complete. Updated calls: ') . $repaired);

        return self::SUCCESS;
    }
}
