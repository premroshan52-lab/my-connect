<?php

namespace App\Services\CRM;

use App\Enums\LeadStatus;
use App\Events\LeadAssigned;
use App\Events\LeadUpdated;
use App\Models\Customer;
use App\Models\Lead;
use App\Models\LeadActivity;
use App\Models\LeadAssignment;
use App\Models\User;
use App\Notifications\SystemAlertNotification;
use App\Services\Audit\AuditService;
use App\Support\PhoneNormalizer;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class LeadService
{
    public function __construct(private readonly AuditService $audit) {}

    public function createLead(User $actor, array $data): Lead
    {
        return DB::transaction(function () use ($actor, $data) {
            $branchId = $actor->isSuperAdmin() && ! empty($data['branch_id'])
                ? (int) $data['branch_id']
                : (int) $actor->branch_id;

            if (! empty($data['customer_id'])) {
                $customer = Customer::where('organization_id', $actor->organization_id)
                    ->where('branch_id', $branchId)
                    ->findOrFail((int) $data['customer_id']);
            } else {
                $normalizedPhone = PhoneNormalizer::normalize($data['phone'] ?? '');
                $customer = Customer::where('organization_id', $actor->organization_id)
                    ->where('branch_id', $branchId)
                    ->where('phone', $normalizedPhone)
                    ->first();

                if (! $customer) {
                    $customer = Customer::create([
                        'organization_id' => $actor->organization_id,
                        'branch_id' => $branchId,
                        'assigned_user_id' => $data['assigned_user_id'] ?? $actor->id,
                        'name' => $data['name'] ?? $data['title'],
                        'phone' => $normalizedPhone ?: ($data['phone'] ?? ''),
                        'email' => $data['email'] ?? null,
                        'company' => $data['company'] ?? null,
                        'source' => $data['source'] ?? 'Inbound PBX',
                        'status' => 'active',
                        'consent_status' => 'granted',
                    ]);
                }
            }

            $assigneeId = ! empty($data['assigned_user_id'])
                ? (int) $data['assigned_user_id']
                : ($customer->assigned_user_id ?? $actor->id);

            $assignee = User::where('organization_id', $actor->organization_id)
                ->where('branch_id', $branchId)
                ->findOrFail($assigneeId);

            $lead = Lead::create([
                'organization_id' => $actor->organization_id,
                'branch_id' => $branchId,
                'customer_id' => $customer->id,
                'assigned_user_id' => $assignee->id,
                'team_id' => $data['team_id'] ?? $assignee->teams()->first()?->id,
                'title' => $data['title'] ?? "{$customer->name} — Opportunity",
                'source' => $data['source'] ?? $customer->source ?? 'Inbound PBX',
                'status' => $data['status'] ?? LeadStatus::New->value,
                'priority' => $data['priority'] ?? 'medium',
                'estimated_value' => $data['estimated_value'] ?? 0,
                'currency' => $data['currency'] ?? ($actor->organization->currency ?? 'INR'),
                'probability' => $data['probability'] ?? 25,
                'next_follow_up_at' => $data['next_follow_up_at'] ?? null,
            ]);

            LeadAssignment::create([
                'lead_id' => $lead->id,
                'assigned_by' => $actor->id,
                'previous_user_id' => null,
                'assigned_user_id' => $assignee->id,
                'assigned_at' => now(),
                'reason' => 'Lead created',
            ]);

            LeadActivity::create([
                'lead_id' => $lead->id,
                'user_id' => $actor->id,
                'activity_type' => 'created',
                'description' => "Lead created in {$lead->status} stage",
            ]);

            $this->audit->log($actor, 'lead.created', $lead, ['branch_id' => $branchId]);

            DB::afterCommit(fn () => event(new LeadAssigned($lead)));

            return $lead->load(['customer.notes', 'assignedUser', 'activities.user']);
        });
    }

    public function assignLead(User $actor, Lead $lead, int $targetUserId, ?string $reason = null): Lead
    {
        return DB::transaction(function () use ($actor, $lead, $targetUserId, $reason) {
            $assignee = User::where('organization_id', $lead->organization_id)
                ->where('branch_id', $lead->branch_id)
                ->findOrFail($targetUserId);

            if (! $actor->isSuperAdmin() && $actor->branch_id !== $lead->branch_id) {
                throw new AuthorizationException('Cross-branch lead assignment is forbidden.');
            }

            $previousUserId = $lead->assigned_user_id;
            $nextStatus = $lead->status === LeadStatus::New->value
                ? LeadStatus::Assigned->value
                : $lead->status;

            $lead->update([
                'assigned_user_id' => $assignee->id,
                'status' => $nextStatus,
            ]);

            LeadAssignment::create([
                'lead_id' => $lead->id,
                'assigned_by' => $actor->id,
                'previous_user_id' => $previousUserId,
                'assigned_user_id' => $assignee->id,
                'assigned_at' => now(),
                'reason' => $reason ?? 'Manual assignment',
            ]);

            LeadActivity::create([
                'lead_id' => $lead->id,
                'user_id' => $actor->id,
                'activity_type' => $previousUserId ? 'reassigned' : 'assigned',
                'description' => "Assigned to {$assignee->name}",
                'metadata' => ['previous_user_id' => $previousUserId, 'assigned_user_id' => $assignee->id],
            ]);

            $assignee->notify(new SystemAlertNotification(
                kind: 'lead_assigned',
                title: 'Lead Assigned',
                message: "{$lead->title} has been assigned to your queue.",
                actionRoute: 'crm',
                branchId: $lead->branch_id,
            ));

            $this->audit->log($actor, 'lead.assigned', $lead, ['assigned_user_id' => $assignee->id]);

            DB::afterCommit(fn () => event(new LeadAssigned($lead)));

            return $lead->fresh(['customer.notes', 'assignedUser', 'activities.user']);
        });
    }

    public function updateStatus(User $actor, Lead $lead, string $nextStatusValue, ?string $lostReason = null): Lead
    {
        $current = LeadStatus::from($lead->status);
        $next = LeadStatus::from($nextStatusValue);

        if (! $current->canTransitionTo($next)) {
            throw ValidationException::withMessages([
                'status' => ["Invalid lead status transition from {$current->value} to {$next->value}."],
            ]);
        }

        return DB::transaction(function () use ($actor, $lead, $next, $lostReason) {
            $lead->update([
                'status' => $next->value,
                'converted_at' => $next === LeadStatus::Converted ? ($lead->converted_at ?? now()) : $lead->converted_at,
                'lost_reason' => $next === LeadStatus::Lost ? ($lostReason ?? $lead->lost_reason) : $lead->lost_reason,
                'probability' => $next === LeadStatus::Converted ? 100 : ($next === LeadStatus::Lost ? 0 : $lead->probability),
            ]);

            LeadActivity::create([
                'lead_id' => $lead->id,
                'user_id' => $actor->id,
                'activity_type' => 'status_changed',
                'description' => "Pipeline status updated to {$next->value}",
            ]);

            $this->audit->log($actor, 'lead.status_updated', $lead, ['status' => $next->value]);

            DB::afterCommit(fn () => event(new LeadUpdated($lead)));

            return $lead->fresh(['customer.notes', 'assignedUser', 'activities.user']);
        });
    }
}
