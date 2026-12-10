<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ExtensionResource;
use App\Models\Extension;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ExtensionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();
        $query = Extension::where('organization_id', $actor->organization_id)->with('user');

        if (! $actor->isSuperAdmin()) {
            $query->whereHas('user', fn ($q) => $q->where('branch_id', $actor->branch_id));
        }

        return ApiResponse::success(ExtensionResource::collection($query->orderBy('extension_number')->get()));
    }

    public function update(Request $request, Extension $extension): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->hasPermissionTo('extensions.manage'), 403, 'Access denied');
        abort_if($extension->organization_id !== $actor->organization_id, 403, 'Access denied');
        abort_if(! $actor->isSuperAdmin() && $extension->user?->branch_id !== $actor->branch_id, 403, 'Branch isolation violation');

        $validated = $request->validate([
            'status' => ['required', 'in:active,inactive'],
        ]);

        $extension->update($validated);

        return ApiResponse::success(new ExtensionResource($extension->load('user')), 'Extension updated');
    }
}
