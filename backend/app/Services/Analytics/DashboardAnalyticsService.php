<?php

namespace App\Services\Analytics;

use App\Enums\CallStatus;
use App\Enums\LeadStatus;
use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Call;
use App\Models\EmployeeStatus;
use App\Models\FollowUp;
use App\Models\Lead;
use App\Models\TelephonyAccount;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class DashboardAnalyticsService
{
    public function resolveDateRange(string $range, ?string $from = null, ?string $to = null): array
    {
        if ($from && $to) {
            return [Carbon::parse($from)->startOfDay(), Carbon::parse($to)->endOfDay()];
        }

        $days = match ($range) {
            '7d' => 7,
            '90d' => 90,
            default => 30,
        };

        return [now()->subDays($days)->startOfDay(), now()->endOfDay()];
    }

    public function overview(User $actor, array $filters = []): array
    {
        $branchScope = $actor->isSuperAdmin() ? ($filters['branch_id'] ?? 'all') : (string) $actor->branch_id;
        $range = $filters['range'] ?? '30d';
        $cacheKey = "dashboard:overview:org:{$actor->organization_id}:user:{$actor->id}:branch:{$branchScope}:range:{$range}";

        return Cache::remember($cacheKey, now()->addSeconds(30), function () use ($actor, $filters, $range) {
            [$start, $end] = $this->resolveDateRange($range, $filters['from'] ?? null, $filters['to'] ?? null);
            $periodDays = max(1, (int) $start->diffInDays($end));
            $prevStart = (clone $start)->subDays($periodDays);
            $prevEnd = (clone $start)->subSecond();

            $leadsQuery = Lead::forActor($actor);
            $callsQuery = Call::forActor($actor)->whereBetween('started_at', [$start, $end]);
            $prevCallsQuery = Call::forActor($actor)->whereBetween('started_at', [$prevStart, $prevEnd]);
            $followUpsQuery = FollowUp::forActor($actor);

            if ($actor->isSuperAdmin() && ! empty($filters['branch_id']) && $filters['branch_id'] !== 'all') {
                $leadsQuery->where('branch_id', $filters['branch_id']);
                $callsQuery->where('branch_id', $filters['branch_id']);
                $prevCallsQuery->where('branch_id', $filters['branch_id']);
                $followUpsQuery->where('branch_id', $filters['branch_id']);
            }

            $totalLeads = (clone $leadsQuery)->count();
            $assignedLeads = (clone $leadsQuery)->whereNotNull('assigned_user_id')->count();
            $convertedLeads = (clone $leadsQuery)->where('status', LeadStatus::Converted->value)->count();
            $pipelineValue = (float) (clone $leadsQuery)->where('status', '!=', LeadStatus::Lost->value)->sum('estimated_value');

            $totalCalls = (clone $callsQuery)->count();
            $prevTotalCalls = (clone $prevCallsQuery)->count();
            $callsDeltaPct = $prevTotalCalls > 0
                ? round((($totalCalls - $prevTotalCalls) / $prevTotalCalls) * 100, 1)
                : null;

            $activeCalls = (clone $callsQuery)->whereIn('status', [
                CallStatus::Initiated->value,
                CallStatus::Connecting->value,
                CallStatus::Ringing->value,
                CallStatus::Connected->value,
                CallStatus::OnHold->value,
            ])->count();
            $incomingCalls = (clone $callsQuery)->where('direction', 'inbound')->count();
            $outgoingCalls = (clone $callsQuery)->where('direction', 'outbound')->count();
            $answeredCalls = (clone $callsQuery)->where('status', CallStatus::Completed->value)->count();
            $missedCalls = (clone $callsQuery)->where('status', CallStatus::Missed->value)->count();
            $failedCalls = (clone $callsQuery)->where('status', CallStatus::Failed->value)->count();
            $totalDuration = (int) (clone $callsQuery)->sum('duration_seconds');
            $avgDuration = $answeredCalls > 0 ? (int) round($totalDuration / $answeredCalls) : 0;

            $avgAnswerSec = (int) round((float) ((clone $callsQuery)
                ->whereNotNull('answered_at')
                ->whereNotNull('started_at')
                ->selectRaw('AVG(TIMESTAMPDIFF(SECOND, started_at, answered_at)) as avg_ans')
                ->value('avg_ans') ?? 0));

            $pendingFollowUps = (clone $followUpsQuery)->where('status', 'pending')->count();
            $overdueFollowUps = (clone $followUpsQuery)->where('status', 'overdue')->count();

            $empQuery = User::where('organization_id', $actor->organization_id)->where('status', 'active');
            $branchQuery = Branch::where('organization_id', $actor->organization_id);
            $presenceQuery = EmployeeStatus::where('organization_id', $actor->organization_id);

            if (! $actor->isSuperAdmin()) {
                $empQuery->where('branch_id', $actor->branch_id);
                $branchQuery->where('id', $actor->branch_id);
                $presenceQuery->where('branch_id', $actor->branch_id);
            } elseif (! empty($filters['branch_id']) && $filters['branch_id'] !== 'all') {
                $empQuery->where('branch_id', $filters['branch_id']);
                $branchQuery->where('id', $filters['branch_id']);
                $presenceQuery->where('branch_id', $filters['branch_id']);
            }

            $totalEmployees = $empQuery->count();
            $availableEmployees = $presenceQuery->whereIn('status', ['online', 'on_call'])->count();

            return [
                'currency' => $actor->organization->currency ?? 'INR',
                'timezone' => $actor->organization->timezone ?? 'Asia/Kolkata',
                'total_branches' => $branchQuery->count(),
                'total_employees' => $totalEmployees,
                'available_employees' => $availableEmployees,
                'active_calls' => $activeCalls,
                'total_calls' => $totalCalls,
                'previous_period_calls' => $prevTotalCalls,
                'calls_delta_pct' => $callsDeltaPct,
                'incoming_calls' => $incomingCalls,
                'outgoing_calls' => $outgoingCalls,
                'answered_calls' => $answeredCalls,
                'missed_calls' => $missedCalls,
                'failed_calls' => $failedCalls,
                'average_call_duration_seconds' => $avgDuration,
                'average_answer_time_seconds' => max(0, $avgAnswerSec),
                'total_call_duration_seconds' => $totalDuration,
                'active_pipeline_value' => $pipelineValue,
                'total_leads' => $totalLeads,
                'assigned_leads' => $assignedLeads,
                'converted_leads' => $convertedLeads,
                'lead_conversion_rate' => $totalLeads > 0 ? round(($convertedLeads / $totalLeads) * 100, 1) : 0.0,
                'pending_follow_ups' => $pendingFollowUps,
                'overdue_follow_ups' => $overdueFollowUps,
            ];
        });
    }

    public function callTrends(User $actor, array $filters = []): array
    {
        [$start, $end] = $this->resolveDateRange($filters['range'] ?? '30d', $filters['from'] ?? null, $filters['to'] ?? null);

        $query = Call::forActor($actor)
            ->whereBetween('started_at', [$start, $end])
            ->selectRaw("DATE(started_at) as day, SUM(CASE WHEN direction='outbound' THEN 1 ELSE 0 END) as outbound, SUM(CASE WHEN direction='inbound' THEN 1 ELSE 0 END) as inbound, SUM(CASE WHEN status='completed' THEN 1 ELSE 0 END) as answered")
            ->groupBy('day')
            ->orderBy('day');

        if ($actor->isSuperAdmin() && ! empty($filters['branch_id']) && $filters['branch_id'] !== 'all') {
            $query->where('branch_id', $filters['branch_id']);
        }

        return $query->get()->toArray();
    }

    public function conversionFunnel(User $actor, array $filters = []): array
    {
        $query = Lead::forActor($actor)
            ->selectRaw('status, COUNT(*) as count, COALESCE(SUM(estimated_value), 0) as value')
            ->groupBy('status');

        if ($actor->isSuperAdmin() && ! empty($filters['branch_id']) && $filters['branch_id'] !== 'all') {
            $query->where('branch_id', $filters['branch_id']);
        }

        return $query->get()->toArray();
    }

    public function branchPerformance(User $actor): array
    {
        $query = Branch::where('organization_id', $actor->organization_id)
            ->withCount([
                'users',
                'calls',
                'leads',
                'leads as converted_count' => fn ($q) => $q->where('status', LeadStatus::Converted->value),
            ]);

        if (! $actor->isSuperAdmin()) {
            $query->where('id', $actor->branch_id);
        }

        return $query->get()->map(fn (Branch $b) => [
            'branch_id' => (string) $b->id,
            'name' => $b->name,
            'code' => $b->code,
            'users_count' => $b->users_count,
            'calls_count' => $b->calls_count,
            'leads_count' => $b->leads_count,
            'converted_count' => $b->converted_count,
            'conversion_rate' => $b->leads_count > 0 ? round(($b->converted_count / $b->leads_count) * 100, 1) : 0.0,
        ])->toArray();
    }

    public function employeePerformance(User $actor, array $filters = []): array
    {
        $query = User::where('organization_id', $actor->organization_id)
            ->with(['extension', 'presenceStatus'])
            ->withCount([
                'calls',
                'assignedLeads as converted_leads' => fn ($q) => $q->where('status', LeadStatus::Converted->value),
            ]);

        if (! $actor->isSuperAdmin()) {
            $query->where('branch_id', $actor->branch_id);
        } elseif (! empty($filters['branch_id']) && $filters['branch_id'] !== 'all') {
            $query->where('branch_id', $filters['branch_id']);
        }

        if ($actor->isEmployee()) {
            $query->where('id', $actor->id);
        }

        return $query->limit(25)->get()->map(fn (User $u) => [
            'employee_id' => (string) $u->id,
            'name' => $u->name,
            'extension' => $u->extension?->extension_number ?? '000',
            'status' => $u->presenceStatus?->status ?? 'offline',
            'calls_count' => $u->calls_count,
            'converted_leads' => $u->converted_leads,
        ])->toArray();
    }

    public function liveConnections(User $actor): array
    {
        $account = TelephonyAccount::where('organization_id', $actor->organization_id)->with('virtualNumbers')->first();
        $activeCalls = Call::forActor($actor)
            ->whereIn('status', [CallStatus::Initiated->value, CallStatus::Connecting->value, CallStatus::Ringing->value, CallStatus::Connected->value, CallStatus::OnHold->value])
            ->count();

        return [
            'telephony_provider' => $account?->provider,
            'telephony_status' => $account?->status ?? 'unconfigured',
            'is_simulated' => ($account?->provider ?? '') === 'mock',
            'active_calls_count' => $activeCalls,
            'virtual_numbers' => $account?->virtualNumbers->map(fn ($vn) => [
                'id' => (string) $vn->id,
                'phone_number' => $vn->phone_number,
                'purpose' => $vn->purpose,
                'status' => $vn->status,
            ])->values() ?? [],
            'websocket_driver' => config('broadcasting.default'),
        ];
    }

    public function recentActivity(User $actor): array
    {
        $query = AuditLog::where('organization_id', $actor->organization_id)
            ->with('user:id,name')
            ->latest('created_at')
            ->limit(15);

        if (! $actor->isSuperAdmin()) {
            $query->where('branch_id', $actor->branch_id);
        }

        return $query->get()->map(fn (AuditLog $log) => [
            'id' => (string) $log->id,
            'actor' => $log->user?->name ?? 'System',
            'action' => $log->action,
            'target' => $log->auditable_type ? class_basename($log->auditable_type) . ' #' . $log->auditable_id : 'System',
            'branchId' => $log->branch_id ? (string) $log->branch_id : '',
            'timestamp' => $log->created_at?->toIso8601String(),
            'category' => str_starts_with($log->action, 'call') ? 'call' : (str_starts_with($log->action, 'auth') ? 'security' : 'crm'),
        ])->toArray();
    }
}
