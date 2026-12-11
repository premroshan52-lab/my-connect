<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\CallOutcome;
use App\Enums\CallStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\CallResource;
use App\Models\Call;
use App\Models\Lead;
use App\Models\TelephonyAccount;
use App\Services\Telephony\CallDispositionService;
use App\Services\Telephony\CallRecordingService;
use App\Services\Telephony\CallRoutingService;
use App\Services\Telephony\TelephonyManager;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\Rule;

class CallController extends Controller
{
    public function __construct(
        private readonly CallRoutingService $routing,
        private readonly CallDispositionService $dispositions,
        private readonly TelephonyManager $telephony,
        private readonly CallRecordingService $recordings,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Call::class);
        $actor = $request->user();

        $query = Call::forActor($actor)
            ->with(['customer', 'extension', 'user', 'disposition', 'recording', 'branch']);

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id')) && $branchId !== 'all') {
            $query->where('branch_id', $branchId);
        }

        if ($direction = $request->query('direction')) {
            $query->where('direction', $direction);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($outcome = $request->query('outcome')) {
            if ($outcome === 'pending') {
                $query->whereDoesntHave('disposition');
            } else {
                $query->whereHas('disposition', fn ($q) => $q->where('outcome', $outcome));
            }
        }

        if ($dateFrom = $request->query('date_from')) {
            $query->where('started_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->query('date_to')) {
            $query->where('started_at', '<=', $dateTo);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('provider_call_id', 'like', "%{$search}%")
                    ->orWhere('to_number', 'like', "%{$search}%")
                    ->orWhere('from_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($cq) => $cq->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('extension', fn ($eq) => $eq->where('extension_number', 'like', "%{$search}%"));
            });
        }

        $sortBy = match ($request->query('sort_by')) {
            'duration_seconds', 'status', 'started_at' => $request->query('sort_by'),
            default => 'started_at',
        };
        $sortDir = $request->query('sort_dir') === 'asc' ? 'asc' : 'desc';

        $paginator = $query->orderBy($sortBy, $sortDir)->paginate(min(100, max(1, (int) $request->query('per_page', 40))));

        return ApiResponse::paginated($paginator, CallResource::collection($paginator->items()));
    }

    public function live(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Call::class);
        $actor = $request->user();

        $activeCalls = Call::forActor($actor)
            ->whereIn('status', CallStatus::activeValues())
            ->with(['customer', 'extension', 'user', 'disposition', 'branch'])
            ->latest('started_at')
            ->get();

        // Rate-limited Exotel API reconciliation for active non-simulated calls
        $account = TelephonyAccount::where('organization_id', $actor->organization_id)->first();
        if ($account && $account->provider === 'exotel') {
            $provider = $this->telephony->resolve($account);
            if (method_exists($provider, 'fetchCallStatus') && method_exists($provider, 'mapPayloadToCallState')) {
                foreach ($activeCalls as $activeCall) {
                    if (! $activeCall->is_simulated && $activeCall->provider_call_id && Cache::add("call:reconcile:{$activeCall->id}", 1, 5)) {
                        $remote = $provider->fetchCallStatus($account, $activeCall);
                        if ($remote) {
                            $mapped = $provider->mapPayloadToCallState($remote);
                            $nextStatus = $mapped['status'] ? CallStatus::tryFrom($mapped['status']) : null;
                            if ($nextStatus && $nextStatus->value !== $activeCall->status) {
                                $activeCall = $this->routing->applyProviderState($activeCall, $nextStatus, [
                                    'conversation_duration' => $mapped['conversation_duration'],
                                    'total_duration' => $mapped['total_duration'],
                                    'failure_reason' => $mapped['failure_reason'],
                                ]);
                            }
                            if (
                                ! empty($mapped['recording_url'])
                                && $activeCall->recording_consent_acknowledged
                                && $activeCall->recording_status !== 'unavailable'
                                && config('telephony.recording_enabled', false)
                            ) {
                                $this->recordings->queueProviderRecording(
                                    $activeCall,
                                    'exotel',
                                    $mapped['recording_url'],
                                    $mapped['recording_sid'] ?? null,
                                    (int) ($mapped['conversation_duration'] ?? $activeCall->duration_seconds),
                                    $activeCall->recording_consent_reference
                                );
                            }
                        }
                    }
                }
                $activeCalls = Call::forActor($actor)
                    ->whereIn('status', CallStatus::activeValues())
                    ->with(['customer', 'extension', 'user', 'disposition', 'branch'])
                    ->latest('started_at')
                    ->get();
            }
        }

        // Return any call waiting for disposition for the current agent (page refresh recovery)
        $pendingDisposition = Call::where('user_id', $actor->id)
            ->where('status', CallStatus::Completed->value)
            ->whereDoesntHave('disposition')
            ->with(['customer', 'extension', 'user', 'branch'])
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
            'recording_consent_acknowledged' => ['sometimes', 'boolean'],
            'recording_consent_reference' => ['nullable', 'string', 'max:120'],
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
        $updated = $this->routing->endCallIdempotently($request->user(), $call);

        return ApiResponse::success(new CallResource($updated), 'Call status synchronized');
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
