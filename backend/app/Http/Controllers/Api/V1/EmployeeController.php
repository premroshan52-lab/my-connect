<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\EmployeeResource;
use App\Models\User;
use App\Services\Audit\AuditService;
use App\Services\Organization\EmployeeOnboardingService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EmployeeController extends Controller
{
    public function __construct(
        private readonly EmployeeOnboardingService $onboarding,
        private readonly AuditService $audit,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', User::class);
        $actor = $request->user();

        $query = User::query()
            ->where('organization_id', $actor->organization_id)
            ->with(['extension', 'presenceStatus', 'teams', 'roles'])
            ->withCount([
                'calls as calls_today_count' => fn ($q) => $q->whereDate('started_at', today()),
            ]);

        if (! $actor->isSuperAdmin()) {
            $query->where('branch_id', $actor->branch_id);
        } elseif ($branchId = $request->query('branch_id')) {
            $query->where('branch_id', $branchId);
        }

        if ($search = $request->query('search')) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")
                ->orWhere('employee_code', 'like', "%{$search}%"));
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        $perPage = min(100, (int) $request->query('per_page', 50));
        $paginator = $query->orderBy('id')->paginate($perPage);

        return ApiResponse::paginated($paginator, EmployeeResource::collection($paginator->items()));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', User::class);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:40'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', Rule::in(UserRole::values())],
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'team_id' => ['nullable', 'integer', 'exists:teams,id'],
            'extension_number' => ['nullable', 'string', 'max:16'],
        ]);

        $employee = $this->onboarding->createEmployee($request->user(), $validated, $request);

        return ApiResponse::success(new EmployeeResource($employee), 'Employee created with unique extension', 201);
    }

    public function show(User $employee): JsonResponse
    {
        $this->authorize('view', $employee);
        $employee->load(['extension', 'presenceStatus', 'teams', 'roles']);

        return ApiResponse::success(new EmployeeResource($employee));
    }

    public function update(Request $request, User $employee): JsonResponse
    {
        $this->authorize('update', $employee);
        $actor = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'department_id' => ['sometimes', 'nullable', 'integer', 'exists:departments,id'],
            'status' => ['sometimes', 'in:active,inactive'],
            'role' => ['sometimes', Rule::in(UserRole::values())],
        ]);

        if (isset($validated['role'])) {
            abort_if(! $actor->isSuperAdmin(), 403, 'Only Super Admin can change roles.');
            $employee->syncRoles([$validated['role']]);
        }

        $employee->update(collect($validated)->except('role')->toArray());
        $this->audit->log($actor, 'employee.updated', $employee, $validated, $request);

        return ApiResponse::success(
            new EmployeeResource($employee->fresh(['extension', 'presenceStatus', 'teams', 'roles'])),
            'Employee updated'
        );
    }

    public function toggleStatus(Request $request, User $employee): JsonResponse
    {
        $this->authorize('update', $employee);
        abort_if($employee->id === $request->user()->id, 422, 'You cannot deactivate your own account.');

        $next = $employee->status === 'active' ? 'inactive' : 'active';
        $employee->update(['status' => $next]);
        $this->audit->log($request->user(), 'employee.status_changed', $employee, ['status' => $next], $request);

        return ApiResponse::success(new EmployeeResource($employee), "Employee marked {$next}");
    }

    public function destroy(Request $request, User $employee): JsonResponse
    {
        $this->authorize('delete', $employee);
        $employee->delete();
        $this->audit->log($request->user(), 'employee.deleted', $employee, [], $request);

        return ApiResponse::success(null, 'Employee archived');
    }
}
