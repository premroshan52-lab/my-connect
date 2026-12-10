<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\LeadStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\TeamResource;
use App\Models\Branch;
use App\Models\Team;
use App\Models\TeamMember;
use App\Models\User;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TeamController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Team::class);
        $actor = $request->user();

        $query = Team::query()
            ->where('organization_id', $actor->organization_id)
            ->with('leader')
            ->withCount([
                'members',
                'leads as converted_leads_count' => fn ($q) => $q->where('status', LeadStatus::Converted->value),
            ]);

        if ($actor->isBranchAdmin()) {
            $query->where('branch_id', $actor->branch_id);
        } elseif ($actor->isTeamLeader()) {
            $query->where('branch_id', $actor->branch_id)->where('leader_id', $actor->id);
        } elseif ($branchId = $request->query('branch_id')) {
            $query->where('branch_id', $branchId);
        }

        return ApiResponse::success(TeamResource::collection($query->orderBy('id')->get()));
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', Team::class);
        $actor = $request->user();

        $validated = $request->validate([
            'branch_id' => ['required', 'integer', 'exists:branches,id'],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'leader_id' => ['nullable', 'integer', 'exists:users,id'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'target' => ['sometimes', 'integer', 'min:1'],
            'member_ids' => ['sometimes', 'array'],
            'member_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $branchId = $actor->isSuperAdmin() ? (int) $validated['branch_id'] : (int) $actor->branch_id;
        Branch::where('organization_id', $actor->organization_id)->findOrFail($branchId);

        $team = Team::create([
            'organization_id' => $actor->organization_id,
            'branch_id' => $branchId,
            'department_id' => $validated['department_id'] ?? null,
            'leader_id' => $validated['leader_id'] ?? null,
            'name' => $validated['name'],
            'description' => $validated['description'] ?? null,
            'target' => $validated['target'] ?? 50,
            'status' => 'active',
        ]);

        if (! empty($validated['member_ids'])) {
            $validMemberIds = User::where('organization_id', $actor->organization_id)
                ->where('branch_id', $branchId)
                ->whereIn('id', $validated['member_ids'])
                ->pluck('id');
            foreach ($validMemberIds as $uid) {
                TeamMember::firstOrCreate(['team_id' => $team->id, 'user_id' => $uid]);
            }
        }

        $this->audit->log($actor, 'team.created', $team, [], $request);

        return ApiResponse::success(new TeamResource($team->load('leader')->loadCount('members')), 'Team created', 201);
    }

    public function update(Request $request, Team $team): JsonResponse
    {
        $this->authorize('update', $team);
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'description' => ['sometimes', 'nullable', 'string', 'max:500'],
            'leader_id' => ['sometimes', 'nullable', 'integer', 'exists:users,id'],
            'target' => ['sometimes', 'integer', 'min:1'],
            'status' => ['sometimes', 'in:active,inactive'],
        ]);

        $team->update($validated);
        $this->audit->log($request->user(), 'team.updated', $team, $validated, $request);

        return ApiResponse::success(new TeamResource($team->load('leader')->loadCount('members')), 'Team updated');
    }

    public function destroy(Request $request, Team $team): JsonResponse
    {
        $this->authorize('delete', $team);
        $team->delete();
        $this->audit->log($request->user(), 'team.deleted', $team, [], $request);

        return ApiResponse::success(null, 'Team deleted');
    }
}
