<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrganizationController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $org = Organization::where('id', $user->organization_id)->get();

        return ApiResponse::success($org, 'Organization retrieved');
    }

    public function show(Request $request, Organization $organization): JsonResponse
    {
        abort_if($request->user()->organization_id !== $organization->id, 403, 'Access denied');

        return ApiResponse::success($organization);
    }

    public function update(Request $request, Organization $organization): JsonResponse
    {
        $user = $request->user();
        abort_if(! $user->isSuperAdmin() || $user->organization_id !== $organization->id, 403, 'Only Super Admin can update organization.');

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:255'],
            'email' => ['sometimes', 'nullable', 'email'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'address' => ['sometimes', 'nullable', 'string', 'max:500'],
            'timezone' => ['sometimes', 'string', 'max:64'],
            'currency' => ['sometimes', 'string', 'max:8'],
        ]);

        $organization->update($validated);
        $this->audit->log($user, 'organization.updated', $organization, $validated, $request);

        return ApiResponse::success($organization, 'Organization updated');
    }
}
