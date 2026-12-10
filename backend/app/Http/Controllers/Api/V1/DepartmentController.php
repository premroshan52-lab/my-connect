<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\DepartmentResource;
use App\Models\Branch;
use App\Models\Department;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DepartmentController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Department::where('organization_id', $user->organization_id);

        if (! $user->isSuperAdmin()) {
            $query->where('branch_id', $user->branch_id);
        } elseif ($branchId = $request->query('branch_id')) {
            $query->where('branch_id', $branchId);
        }

        return ApiResponse::success(DepartmentResource::collection($query->orderBy('name')->get()));
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if(! $user->hasPermissionTo('departments.manage'), 403, 'Access denied');

        $validated = $request->validate([
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $branchId = $user->isSuperAdmin() ? (int) $validated['branch_id'] : (int) $user->branch_id;
        Branch::where('organization_id', $user->organization_id)->findOrFail($branchId);

        $dept = Department::create([
            'organization_id' => $user->organization_id,
            'branch_id' => $branchId,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'status' => 'active',
        ]);

        $this->audit->log($user, 'department.created', $dept, [], $request);

        return ApiResponse::success(new DepartmentResource($dept), 'Department created', 201);
    }

    public function update(Request $request, Department $department): JsonResponse
    {
        $user = $request->user();
        abort_if(! $user->hasPermissionTo('departments.manage'), 403, 'Access denied');
        abort_if($department->organization_id !== $user->organization_id, 403, 'Access denied');
        abort_if(! $user->isSuperAdmin() && $department->branch_id !== $user->branch_id, 403, 'Branch isolation violation');

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $department->update($validated);
        $this->audit->log($user, 'department.updated', $department, $validated, $request);

        return ApiResponse::success(new DepartmentResource($department), 'Department updated');
    }
}
