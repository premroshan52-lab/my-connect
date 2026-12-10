<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use App\Models\CustomerNote;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use App\Support\PhoneNormalizer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomerController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Customer::class);
        $actor = $request->user();

        $query = Customer::forActor($actor)->with('assignedUser');

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id'))) {
            $query->where('branch_id', $branchId);
        }

        if ($search = $request->query('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('phone', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('company', 'like', "%{$search}%"));
        }

        $paginator = $query->latest('id')->paginate(min(100, (int) $request->query('per_page', 30)));

        return ApiResponse::paginated($paginator, CustomerResource::collection($paginator->items()));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', Customer::class);
        $actor = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:32'],
            'email' => ['nullable', 'email'],
            'company' => ['nullable', 'string', 'max:160'],
            'source' => ['nullable', 'string', 'max:64'],
            'branch_id' => ['sometimes', 'integer', 'exists:branches,id'],
            'consent_status' => ['sometimes', 'in:granted,pending,revoked'],
            'do_not_call' => ['sometimes', 'boolean'],
        ]);

        $branchId = $actor->isSuperAdmin() && ! empty($validated['branch_id'])
            ? (int) $validated['branch_id']
            : (int) $actor->branch_id;

        $phone = PhoneNormalizer::normalize($validated['phone']);

        if (Customer::where('organization_id', $actor->organization_id)->where('phone', $phone)->exists()) {
            return ApiResponse::error('A customer with this phone number already exists.', [
                'phone' => ['Duplicate customer phone number in organization.'],
            ], 409);
        }

        $customer = Customer::create([
            ...$validated,
            'organization_id' => $actor->organization_id,
            'branch_id' => $branchId,
            'assigned_user_id' => $actor->id,
            'phone' => $phone,
            'source' => $validated['source'] ?? 'Inbound PBX',
            'status' => 'active',
        ]);

        $this->audit->log($actor, 'customer.created', $customer, [], $request);

        return ApiResponse::success(new CustomerResource($customer), 'Customer created', 201);
    }

    public function show(Customer $customer): JsonResponse
    {
        $this->authorize('view', $customer);
        $customer->load('assignedUser');

        return ApiResponse::success(new CustomerResource($customer));
    }

    public function update(Request $request, Customer $customer): JsonResponse
    {
        $this->authorize('update', $customer);
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['sometimes', 'string', 'max:32'],
            'email' => ['sometimes', 'nullable', 'email'],
            'company' => ['sometimes', 'nullable', 'string', 'max:160'],
            'status' => ['sometimes', 'in:active,archived'],
            'consent_status' => ['sometimes', 'in:granted,pending,revoked'],
            'do_not_call' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['phone'])) {
            $validated['phone'] = PhoneNormalizer::normalize($validated['phone']);
        }

        $customer->update($validated);
        $this->audit->log($request->user(), 'customer.updated', $customer, $validated, $request);

        return ApiResponse::success(new CustomerResource($customer), 'Customer updated');
    }

    public function destroy(Request $request, Customer $customer): JsonResponse
    {
        $this->authorize('delete', $customer);
        $customer->delete();
        $this->audit->log($request->user(), 'customer.deleted', $customer, [], $request);

        return ApiResponse::success(null, 'Customer archived');
    }

    public function timeline(Request $request, Customer $customer): JsonResponse
    {
        $this->authorize('view', $customer);

        $notes = $customer->notes()->with('user:id,name')->get()->map(fn ($n) => [
            'id' => 'note-' . $n->id,
            'type' => 'note',
            'title' => 'Customer Note',
            'description' => $n->note,
            'actorName' => $n->user?->name ?? 'Agent',
            'timestamp' => $n->created_at?->toIso8601String(),
        ]);

        $calls = $customer->calls()->with(['user:id,name', 'disposition'])->get()->map(fn ($c) => [
            'id' => 'call-' . $c->id,
            'type' => 'call',
            'title' => ucfirst($c->direction) . ' Call (' . $c->status . ')',
            'description' => $c->disposition?->notes ?? "Duration {$c->duration_seconds}s",
            'actorName' => $c->user?->name ?? 'System',
            'timestamp' => ($c->started_at ?? $c->created_at)?->toIso8601String(),
            'outcome' => $c->disposition?->outcome,
            'durationSec' => $c->duration_seconds,
        ]);

        $followUps = $customer->followUps()->with('assignedUser:id,name')->get()->map(fn ($f) => [
            'id' => 'fu-' . $f->id,
            'type' => 'follow_up',
            'title' => "Follow-up: {$f->title}",
            'description' => $f->notes ?? '',
            'actorName' => $f->assignedUser?->name ?? 'Agent',
            'timestamp' => $f->scheduled_at?->toIso8601String(),
        ]);

        $timeline = $notes->concat($calls)->concat($followUps)
            ->sortByDesc('timestamp')
            ->values();

        return ApiResponse::success([
            'customer' => new CustomerResource($customer),
            'timeline' => $timeline,
        ]);
    }

    public function addNote(Request $request, Customer $customer): JsonResponse
    {
        $this->authorize('update', $customer);
        $validated = $request->validate([
            'note' => ['required', 'string', 'max:2000'],
        ]);

        $note = CustomerNote::create([
            'customer_id' => $customer->id,
            'user_id' => $request->user()->id,
            'note' => $validated['note'],
        ]);

        $this->audit->log($request->user(), 'customer.note_added', $customer, ['note_id' => $note->id], $request);

        return ApiResponse::success($note->load('user:id,name'), 'Note saved', 201);
    }
}
