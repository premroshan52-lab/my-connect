<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CallRecordingResource;
use App\Models\CallRecording;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RecordingController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', CallRecording::class);
        $actor = $request->user();

        $query = CallRecording::forActor($actor)->with(['call.customer', 'call.user']);

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id')) && $branchId !== 'all') {
            $query->where('branch_id', $branchId);
        }

        $paginator = $query->latest('recorded_at')->paginate(min(100, (int) $request->query('per_page', 30)));

        return ApiResponse::paginated($paginator, CallRecordingResource::collection($paginator->items()));
    }

    public function show(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('view', $recording);
        $this->audit->log($request->user(), 'recording.viewed', $recording, [], $request);

        return ApiResponse::success(new CallRecordingResource($recording->load(['call.customer', 'call.user'])));
    }

    public function playback(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('view', $recording);
        $this->audit->log($request->user(), 'recording.playback_requested', $recording, [], $request);

        $resource = (new CallRecordingResource($recording->load('call')))->toArray($request);

        return ApiResponse::success([
            'playback_url' => $resource['playbackUrl'],
            'expires_in_seconds' => 600,
        ]);
    }

    public function download(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('download', $recording);
        $this->audit->log($request->user(), 'recording.download_requested', $recording, [], $request);

        $resource = (new CallRecordingResource($recording->load('call')))->toArray($request);

        return ApiResponse::success([
            'download_url' => $resource['downloadUrl'],
            'expires_in_seconds' => 600,
        ]);
    }

    public function stream(Request $request, CallRecording $recording): StreamedResponse
    {
        abort_unless($request->hasValidSignature(), 403, 'Invalid or expired recording signature.');
        if ($request->user()) {
            $this->authorize('view', $recording);
        }

        $disk = $recording->storage_disk ?: 'local';
        abort_unless(Storage::disk($disk)->exists($recording->storage_key), 404, 'Recording file missing.');

        $mode = $request->query('mode', 'playback');
        if ($mode === 'download') {
            return Storage::disk($disk)->download($recording->storage_key, "recording-{$recording->id}.wav");
        }

        return Storage::disk($disk)->response($recording->storage_key, "recording-{$recording->id}.wav", [
            'Content-Type' => 'audio/wav',
        ]);
    }
}
