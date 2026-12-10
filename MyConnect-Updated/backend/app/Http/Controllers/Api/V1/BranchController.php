<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\LeadStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\BranchResource;
use App\Models\Branch;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BranchController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Branch::query()
            ->where('organization_id', $user->organization_id)
            ->withCount([
                'users',
                'leads as converted_leads_count' => fn ($q) => $q->where('status', LeadStatus::Converted->value),
            ]);

        if (! $user->isSuperAdmin()) {
            $query->where('id', $user->branch_id);
        }

        if ($search = $request->query('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $branches = $query->orderBy('id')->get();

        return ApiResponse::success(BranchResource::collection($branches), 'Branches retrieved');
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', Branch::class);
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'code' => ['required', 'string', 'max:24', 'unique:branches,code,NULL,id,organization_id,' . $user->organization_id],
            'location' => ['nullable', 'string', 'max:120'],
            'address' => ['nullable', 'string', 'max:500'],
            'email' => ['nullable', 'email'],
            'phone' => ['nullable', 'string', 'max:40'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $branch = Branch::create([
            ...$validated,
            'organization_id' => $user->organization_id,
            'status' => $validated['status'] ?? 'active',
        ]);

        $this->audit->log($user, 'branch.created', $branch, ['code' => $branch->code], $request);

        return ApiResponse::success(new BranchResource($branch->loadCount('users')), 'Branch created', 201);
    }

    public function show(Branch $branch): JsonResponse
    {
        $this->authorize('view', $branch);
        $branch->loadCount('users');

        return ApiResponse::success(new BranchResource($branch));
    }

    public function update(Request $request, Branch $branch): JsonResponse
    {
        $this->authorize('update', $branch);
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'location' => ['sometimes', 'nullable', 'string', 'max:120'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'email' => ['sometimes', 'nullable', 'email'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $branch->update($validated);
        $this->audit->log($user, 'branch.updated', $branch, $validated, $request);

        return ApiResponse::success(new BranchResource($branch->loadCount('users')), 'Branch updated');
    }

    public function destroy(Request $request, Branch $branch): JsonResponse
    {
        $this->authorize('delete', $branch);
        $branch->delete();
        $this->audit->log($request->user(), 'branch.deleted', $branch, [], $request);

        return ApiResponse::success(null, 'Branch archived');
    }

    public function toggleStatus(Request $request, Branch $branch): JsonResponse
    {
        $this->authorize('update', $branch);
        $next = $branch->status === 'active' ? 'inactive' : 'active';
        $branch->update(['status' => $next]);
        $this->audit->log($request->user(), 'branch.status_toggled', $branch, ['status' => $next], $request);

        return ApiResponse::success(new BranchResource($branch), "Branch marked {$next}");
    }
}
