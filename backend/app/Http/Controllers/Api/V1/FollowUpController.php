<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\FollowUpResource;
use App\Models\Customer;
use App\Models\FollowUp;
use App\Models\Lead;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FollowUpController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', FollowUp::class);
        $actor = $request->user();

        $query = FollowUp::forActor($actor)->with(['customer', 'assignedUser']);

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id')) && $branchId !== 'all') {
            $query->where('branch_id', $branchId);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $paginator = $query->orderBy('scheduled_at')->paginate(min(100, (int) $request->query('per_page', 50)));

        return ApiResponse::paginated($paginator, FollowUpResource::collection($paginator->items()));
    }

    public function store(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('followups.manage'), 403, 'Access denied');

        $validated = $request->validate([
            'lead_id' => ['nullable', 'integer', 'exists:leads,id'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'title' => ['required', 'string', 'max:200'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'priority' => ['sometimes', 'in:low,medium,high,urgent'],
            'scheduled_at' => ['required', 'date'],
        ]);

        $lead = ! empty($validated['lead_id'])
            ? Lead::forActor($actor)->findOrFail((int) $validated['lead_id'])
            : null;

        $customerId = $lead?->customer_id ?? (int) ($validated['customer_id'] ?? 0);
        $customer = Customer::forActor($actor)->findOrFail($customerId);

        $followUp = FollowUp::create([
            'organization_id' => $actor->organization_id,
            'branch_id' => $customer->branch_id,
            'customer_id' => $customer->id,
            'lead_id' => $lead?->id,
            'assigned_user_id' => $lead?->assigned_user_id ?? $actor->id,
            'title' => $validated['title'],
            'notes' => $validated['notes'] ?? null,
            'priority' => $validated['priority'] ?? 'medium',
            'scheduled_at' => $validated['scheduled_at'],
            'status' => 'pending',
        ]);

        $this->audit->log($actor, 'followup.created', $followUp, [], $request);

        return ApiResponse::success(new FollowUpResource($followUp->load(['customer', 'assignedUser'])), 'Follow-up scheduled', 201);
    }

    public function show(FollowUp $followUp): JsonResponse
    {
        $this->authorize('view', $followUp);

        return ApiResponse::success(new FollowUpResource($followUp->load(['customer', 'assignedUser'])));
    }

    public function update(Request $request, FollowUp $followUp): JsonResponse
    {
        $this->authorize('manage', $followUp);
        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:200'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'priority' => ['sometimes', 'in:low,medium,high,urgent'],
            'scheduled_at' => ['sometimes', 'date'],
        ]);

        $followUp->update($validated);

        return ApiResponse::success(new FollowUpResource($followUp->load(['customer', 'assignedUser'])), 'Follow-up updated');
    }

    public function destroy(FollowUp $followUp): JsonResponse
    {
        $this->authorize('manage', $followUp);
        $followUp->delete();

        return ApiResponse::success(null, 'Follow-up deleted');
    }

    public function complete(Request $request, FollowUp $followUp): JsonResponse
    {
        $this->authorize('manage', $followUp);
        $followUp->update([
            'status' => 'completed',
            'completed_at' => now(),
        ]);

        $this->audit->log($request->user(), 'followup.completed', $followUp, [], $request);

        return ApiResponse::success(new FollowUpResource($followUp->load(['customer', 'assignedUser'])), 'Follow-up completed');
    }

    public function reschedule(Request $request, FollowUp $followUp): JsonResponse
    {
        $this->authorize('manage', $followUp);
        $validated = $request->validate(['scheduled_at' => ['required', 'date']]);

        $followUp->update([
            'scheduled_at' => $validated['scheduled_at'],
            'status' => 'pending',
            'completed_at' => null,
        ]);

        $this->audit->log($request->user(), 'followup.rescheduled', $followUp, $validated, $request);

        return ApiResponse::success(new FollowUpResource($followUp->load(['customer', 'assignedUser'])), 'Follow-up rescheduled');
    }

    public function cancel(Request $request, FollowUp $followUp): JsonResponse
    {
        $this->authorize('manage', $followUp);
        $followUp->update(['status' => 'cancelled']);
        $this->audit->log($request->user(), 'followup.cancelled', $followUp, [], $request);

        return ApiResponse::success(new FollowUpResource($followUp->load(['customer', 'assignedUser'])), 'Follow-up cancelled');
    }
}
