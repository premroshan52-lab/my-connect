<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $actor = $request->user();
        abort_if(! $actor->isSuperAdmin() && ! $actor->hasPermissionTo('audit.view'), 403, 'Audit logs are restricted to Super Admin.');

        $paginator = AuditLog::where('organization_id', $actor->organization_id)
            ->with('user:id,name,email')
            ->latest('created_at')
            ->paginate(50);

        return ApiResponse::paginated($paginator, $paginator->items());
    }
}
