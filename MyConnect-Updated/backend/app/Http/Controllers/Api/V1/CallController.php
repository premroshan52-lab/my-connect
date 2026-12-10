<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\CallOutcome;
use App\Enums\CallStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CallResource;
use App\Models\Call;
use App\Models\Lead;
use App\Services\Telephony\CallDispositionService;
use App\Services\Telephony\CallRoutingService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CallController extends Controller
{
    public function __construct(
        private readonly CallRoutingService $routing,
        private readonly CallDispositionService $dispositions,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Call::class);
        $actor = $request->user();

        $query = Call::forActor($actor)
            ->with(['customer', 'extension', 'user', 'disposition', 'recording']);

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id')) && $branchId !== 'all') {
            $query->where('branch_id', $branchId);
        }

        if ($direction = $request->query('direction')) {
            $query->where('direction', $direction);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $paginator = $query->latest('started_at')->paginate(min(100, (int) $request->query('per_page', 40)));

        return ApiResponse::paginated($paginator, CallResource::collection($paginator->items()));
    }

    public function live(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Call::class);
        $actor = $request->user();

        $activeStatuses = [
            CallStatus::Initiated->value,
            CallStatus::Connecting->value,
            CallStatus::Ringing->value,
            CallStatus::Connected->value,
            CallStatus::OnHold->value,
        ];

        $activeCalls = Call::forActor($actor)
            ->whereIn('status', $activeStatuses)
            ->with(['customer', 'extension', 'user', 'disposition'])
            ->latest('started_at')
            ->get();

        // Also return any call waiting for disposition for the current agent (page refresh recovery)
        $pendingDisposition = Call::where('user_id', $actor->id)
            ->where('status', CallStatus::Completed->value)
            ->whereDoesntHave('disposition')
            ->with(['customer', 'extension', 'user'])
            ->latest('ended_at')
            ->first();

        return ApiResponse::success([
            'active_calls' => CallResource::collection($activeCalls),
            'pending_disposition' => $pendingDisposition ? new CallResource($pendingDisposition) : null,
        ]);
    }

    public function show(Call $call): JsonResponse
    {
        $this->authorize('view', $call);
        $call->load(['customer', 'extension', 'user', 'disposition', 'recording']);

        return ApiResponse::success(new CallResource($call));
    }

    public function initiate(Request $request): JsonResponse
    {
        $this->authorize('initiate', Call::class);

        $validated = $request->validate([
            'to_number' => ['required_without:lead_id', 'nullable', 'string', 'max:32'],
            'lead_id' => ['nullable', 'integer', 'exists:leads,id'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
        ]);

        $call = $this->routing->initiateOutbound($request->user(), $validated);

        return ApiResponse::success(new CallResource($call), 'Outbound call initiated', 201);
    }

    public function simulateIncoming(Request $request): JsonResponse
    {
        $actor = $request->user();
        $leadId = $request->input('lead_id');
        $lead = $leadId ? Lead::forActor($actor)->with('customer')->find($leadId) : null;

        $call = $this->routing->simulateIncoming($actor, $lead);

        return ApiResponse::success(new CallResource($call), 'Simulated incoming call triggered', 201);
    }

    public function answer(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);
        $updated = $this->routing->transitionCall($request->user(), $call, CallStatus::Connected);

        return ApiResponse::success(new CallResource($updated), 'Call answered');
    }

    public function reject(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);
        $updated = $this->routing->transitionCall($request->user(), $call, CallStatus::Missed, [
            'failure_reason' => 'Rejected by agent',
        ]);

        return ApiResponse::success(new CallResource($updated), 'Call declined');
    }

    public function hold(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);
        $updated = $this->routing->transitionCall($request->user(), $call, CallStatus::OnHold);

        return ApiResponse::success(new CallResource($updated), 'Call placed on hold');
    }

    public function resume(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);
        $updated = $this->routing->transitionCall($request->user(), $call, CallStatus::Connected);

        return ApiResponse::success(new CallResource($updated), 'Call resumed');
    }

    public function transfer(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);
        $validated = $request->validate([
            'target_extension' => ['required', 'string', 'max:16'],
        ]);

        $updated = $this->routing->transferCall($request->user(), $call, $validated['target_extension']);

        return ApiResponse::success(new CallResource($updated), 'Call transferred');
    }

    public function end(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);
        $next = $call->answered_at ? CallStatus::Completed : CallStatus::Cancelled;
        $updated = $this->routing->transitionCall($request->user(), $call, $next);

        return ApiResponse::success(new CallResource($updated), 'Call disconnected');
    }

    public function submitDisposition(Request $request, Call $call): JsonResponse
    {
        $this->authorize('operate', $call);

        $validated = $request->validate([
            'outcome' => ['required', Rule::in(CallOutcome::values())],
            'notes' => ['nullable', 'string', 'max:2000'],
            'lead_status' => ['nullable', 'string', 'max:32'],
            'follow_up_required' => ['sometimes', 'boolean'],
            'follow_up_at' => ['nullable', 'date'],
        ]);

        $disposition = $this->dispositions->submit($request->user(), $call, $validated);

        return ApiResponse::success($disposition, 'Call disposition saved and CRM synchronized', 201);
    }
}
