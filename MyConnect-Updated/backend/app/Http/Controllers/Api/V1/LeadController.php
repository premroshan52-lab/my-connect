<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\LeadStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\LeadResource;
use App\Models\Lead;
use App\Services\CRM\LeadService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class LeadController extends Controller
{
    public function __construct(private readonly LeadService $leads) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Lead::class);
        $actor = $request->user();

        $query = Lead::forActor($actor)
            ->with(['customer.notes', 'assignedUser', 'activities.user']);

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id')) && $branchId !== 'all') {
            $query->where('branch_id', $branchId);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($priority = $request->query('priority')) {
            $query->where('priority', $priority);
        }

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($cq) => $cq
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('company', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%"));
            });
        }

        $perPage = min(100, (int) $request->query('per_page', 50));
        $paginator = $query->latest('id')->paginate($perPage);

        return ApiResponse::paginated($paginator, LeadResource::collection($paginator->items()));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', Lead::class);

        $validated = $request->validate([
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'name' => ['required_without:customer_id', 'string', 'max:120'],
            'phone' => ['required_without:customer_id', 'string', 'max:32'],
            'email' => ['nullable', 'email'],
            'company' => ['nullable', 'string', 'max:160'],
            'title' => ['nullable', 'string', 'max:200'],
            'source' => ['nullable', 'string', 'max:64'],
            'priority' => ['sometimes', 'in:low,medium,high,urgent'],
            'estimated_value' => ['sometimes', 'numeric', 'min:0'],
            'branch_id' => ['sometimes', 'integer', 'exists:branches,id'],
            'assigned_user_id' => ['sometimes', 'integer', 'exists:users,id'],
        ]);

        $lead = $this->leads->createLead($request->user(), $validated);

        return ApiResponse::success(new LeadResource($lead), 'Lead created', 201);
    }

    public function show(Lead $lead): JsonResponse
    {
        $this->authorize('view', $lead);
        $lead->load(['customer.notes', 'assignedUser', 'activities.user']);

        return ApiResponse::success(new LeadResource($lead));
    }

    public function update(Request $request, Lead $lead): JsonResponse
    {
        $this->authorize('update', $lead);

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:200'],
            'priority' => ['sometimes', 'in:low,medium,high,urgent'],
            'estimated_value' => ['sometimes', 'numeric', 'min:0'],
            'probability' => ['sometimes', 'integer', 'min:0', 'max:100'],
            'next_follow_up_at' => ['sometimes', 'nullable', 'date'],
        ]);

        $lead->update($validated);

        return ApiResponse::success(
            new LeadResource($lead->fresh(['customer.notes', 'assignedUser', 'activities.user'])),
            'Lead updated'
        );
    }

    public function destroy(Lead $lead): JsonResponse
    {
        $this->authorize('delete', $lead);
        $lead->delete();

        return ApiResponse::success(null, 'Lead archived');
    }

    public function assign(Request $request, Lead $lead): JsonResponse
    {
        $this->authorize('assign', $lead);

        $validated = $request->validate([
            'assigned_user_id' => ['required', 'integer', 'exists:users,id'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $updated = $this->leads->assignLead($request->user(), $lead, (int) $validated['assigned_user_id'], $validated['reason'] ?? null);

        return ApiResponse::success(new LeadResource($updated), 'Lead assigned');
    }

    public function bulkAssign(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('leads.assign'), 403, 'Access denied');

        $validated = $request->validate([
            'lead_ids' => ['required', 'array', 'min:1', 'max:200'],
            'lead_ids.*' => ['integer', 'exists:leads,id'],
            'assigned_user_id' => ['required', 'integer', 'exists:users,id'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $leads = Lead::forActor($actor)->whereIn('id', $validated['lead_ids'])->get();
        abort_if($leads->count() !== count($validated['lead_ids']), 403, 'One or more leads are outside your authorized branch scope.');

        $updatedIds = [];
        foreach ($leads as $lead) {
            $this->leads->assignLead($actor, $lead, (int) $validated['assigned_user_id'], $validated['reason'] ?? 'Bulk assignment');
            $updatedIds[] = $lead->id;
        }

        return ApiResponse::success(['updated_count' => count($updatedIds)], 'Bulk assignment completed');
    }

    public function updateStatus(Request $request, Lead $lead): JsonResponse
    {
        $this->authorize('update', $lead);

        $validated = $request->validate([
            'status' => ['required', Rule::in(LeadStatus::values())],
            'lost_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $updated = $this->leads->updateStatus($request->user(), $lead, $validated['status'], $validated['lost_reason'] ?? null);

        return ApiResponse::success(new LeadResource($updated), 'Lead status updated');
    }
}
