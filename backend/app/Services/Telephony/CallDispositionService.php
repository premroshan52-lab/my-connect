<?php

namespace App\Services\Telephony;

use App\Enums\CallOutcome;
use App\Enums\LeadStatus;
use App\Events\DashboardMetricsUpdated;
use App\Events\LeadUpdated;
use App\Models\Call;
use App\Models\CallDisposition;
use App\Models\FollowUp;
use App\Models\LeadActivity;
use App\Models\User;
use App\Services\Audit\AuditService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CallDispositionService
{
    public function __construct(private readonly AuditService $audit) {}

    public function submit(User $actor, Call $call, array $data): CallDisposition
    {
        if (! \App\Enums\CallStatus::from($call->status)->isTerminal()) {
            throw ValidationException::withMessages([
                'call' => ['Call outcome can only be recorded after the call has ended.'],
            ]);
        }

        if ($call->disposition()->exists()) {
            throw ValidationException::withMessages([
                'disposition' => ['A final disposition has already been recorded for this call.'],
            ]);
        }

        $outcome = CallOutcome::from($data['outcome']);
        $followUpRequired = (bool) ($data['follow_up_required'] ?? false)
            || in_array($outcome, [CallOutcome::FollowUpRequired, CallOutcome::CallbackRequested], true);

        return DB::transaction(function () use ($actor, $call, $data, $outcome, $followUpRequired) {
            $lead = $call->lead;
            $mappedStatus = $data['lead_status'] ?? $outcome->mappedLeadStatus()?->value ?? $lead?->status;

            $disposition = CallDisposition::create([
                'call_id' => $call->id,
                'user_id' => $actor->id,
                'outcome' => $outcome->value,
                'notes' => $data['notes'] ?? null,
                'lead_status' => $mappedStatus,
                'follow_up_required' => $followUpRequired,
                'follow_up_at' => $followUpRequired ? ($data['follow_up_at'] ?? now()->addDay()) : null,
            ]);

            if ($call->customer) {
                $customerUpdates = ['last_contacted_at' => now()];
                if ($outcome === CallOutcome::DoNotCall) {
                    $customerUpdates['do_not_call'] = true;
                    $customerUpdates['consent_status'] = 'revoked';
                }
                $call->customer->update($customerUpdates);
            }

            if ($lead && $mappedStatus) {
                $lead->update([
                    'status' => $mappedStatus,
                    'converted_at' => $mappedStatus === LeadStatus::Converted->value ? ($lead->converted_at ?? now()) : $lead->converted_at,
                    'next_follow_up_at' => $followUpRequired ? $disposition->follow_up_at : $lead->next_follow_up_at,
                ]);

                LeadActivity::create([
                    'lead_id' => $lead->id,
                    'user_id' => $actor->id,
                    'activity_type' => 'call',
                    'description' => $data['notes'] ?: "Call disposed as {$outcome->value}",
                    'metadata' => [
                        'call_id' => $call->id,
                        'outcome' => $outcome->value,
                        'duration_seconds' => $call->duration_seconds,
                    ],
                ]);
            }

            if ($followUpRequired && $call->customer_id) {
                FollowUp::create([
                    'organization_id' => $call->organization_id,
                    'branch_id' => $call->branch_id,
                    'customer_id' => $call->customer_id,
                    'lead_id' => $call->lead_id,
                    'call_id' => $call->id,
                    'assigned_user_id' => $call->user_id ?? $actor->id,
                    'title' => 'Follow-up: ' . ($call->customer?->name ?? $call->to_number),
                    'notes' => $data['notes'] ?? 'Scheduled automatically from call disposition.',
                    'priority' => $outcome === CallOutcome::Interested ? 'high' : 'medium',
                    'scheduled_at' => $disposition->follow_up_at,
                    'status' => 'pending',
                ]);
            }

            $this->audit->log($actor, 'call.disposition_submitted', $call, [
                'outcome' => $outcome->value,
                'lead_status' => $mappedStatus,
            ]);

            // Invalidate cached dashboard metrics for org and branch
            Cache::forget("dashboard:overview:org:{$call->organization_id}:all");
            Cache::forget("dashboard:overview:org:{$call->organization_id}:branch:{$call->branch_id}");

            DB::afterCommit(function () use ($call, $lead) {
                if ($lead) {
                    event(new LeadUpdated($lead->fresh()));
                }
                event(new DashboardMetricsUpdated($call->organization_id, $call->branch_id));
            });

            return $disposition;
        });
    }
}
