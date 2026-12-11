<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\CallRecordingResource;
use App\Models\CallRecording;
use App\Services\Audit\AuditService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RecordingController extends Controller
{
    public function __construct(private readonly AuditService $audit) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', CallRecording::class);
        $actor = $request->user();

        $query = CallRecording::forActor($actor)->with(['call.customer', 'call.user', 'call.extension']);

        if ($actor->isSuperAdmin() && ($branchId = $request->query('branch_id')) && $branchId !== 'all') {
            $query->where('branch_id', $branchId);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        if ($dateFrom = $request->query('date_from')) {
            $query->where('recorded_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->query('date_to')) {
            $query->where('recorded_at', '<=', $dateTo);
        }

        if ($search = trim((string) $request->query('search', ''))) {
            $query->whereHas('call', function ($cq) use ($search) {
                $cq->where('provider_call_id', 'like', "%{$search}%")
                    ->orWhere('to_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($q) => $q->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('user', fn ($q) => $q->where('name', 'like', "%{$search}%"));
            });
        }

        $sortBy = match ($request->query('sort_by')) {
            'duration_seconds', 'file_size', 'status', 'recorded_at' => $request->query('sort_by'),
            default => 'recorded_at',
        };
        $sortDir = $request->query('sort_dir') === 'asc' ? 'asc' : 'desc';

        $paginator = $query->orderBy($sortBy, $sortDir)->paginate(min(100, max(1, (int) $request->query('per_page', 30))));

        return ApiResponse::paginated($paginator, CallRecordingResource::collection($paginator->items()));
    }

    public function show(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('view', $recording);
        $this->audit->log($request->user(), 'recording.viewed', $recording, [
            'call_id' => $recording->call_id,
            'status' => $recording->status,
        ], $request);

        return ApiResponse::success(new CallRecordingResource($recording->load(['call.customer', 'call.user', 'call.extension'])));
    }

    public function status(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('view', $recording);

        return ApiResponse::success([
            'id' => (string) $recording->id,
            'callId' => (string) $recording->call_id,
            'status' => $recording->status,
            'durationSeconds' => $recording->duration_seconds,
            'failureReason' => $recording->failure_reason,
        ]);
    }

    public function playback(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('view', $recording);
        if ($recording->status !== 'available') {
            return ApiResponse::error("Recording is currently {$recording->status}.", null, 409);
        }

        $this->audit->log($request->user(), 'recording.playback_requested', $recording, [
            'call_id' => $recording->call_id,
        ], $request);

        $resource = (new CallRecordingResource($recording->load('call')))->toArray($request);

        return ApiResponse::success([
            'playback_url' => $resource['playbackUrl'],
            'mime_type' => $resource['mimeType'],
            'expires_in_seconds' => 600,
        ]);
    }

    public function download(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('download', $recording);
        if ($recording->status !== 'available') {
            return ApiResponse::error("Recording is currently {$recording->status}.", null, 409);
        }

        $this->audit->log($request->user(), 'recording.download_requested', $recording, [
            'call_id' => $recording->call_id,
        ], $request);

        $resource = (new CallRecordingResource($recording->load('call')))->toArray($request);

        return ApiResponse::success([
            'download_url' => $resource['downloadUrl'],
            'mime_type' => $resource['mimeType'],
            'expires_in_seconds' => 600,
        ]);
    }

    public function destroy(Request $request, CallRecording $recording): JsonResponse
    {
        $this->authorize('delete', $recording);

        $disk = $recording->storage_disk ?: 'local';
        if ($recording->storage_key && Storage::disk($disk)->exists($recording->storage_key)) {
            Storage::disk($disk)->delete($recording->storage_key);
        }

        $recording->update([
            'status' => 'deleted',
            'storage_key' => '',
            'file_size' => 0,
        ]);

        if ($recording->call) {
            $recording->call->update(['recording_status' => 'deleted']);
        }

        $this->audit->log($request->user(), 'recording.deleted', $recording, [
            'call_id' => $recording->call_id,
        ], $request);

        return ApiResponse::success(null, 'Recording deleted');
    }

    public function stream(Request $request, CallRecording $recording): BinaryFileResponse|StreamedResponse|Response
    {
        $mode = $request->query('mode') === 'download' ? 'download' : 'playback';
        $this->authorize($mode === 'download' ? 'download' : 'view', $recording);

        abort_unless($request->hasValidSignature(false), 403, 'Invalid or expired recording signature.');

        if ($recording->status === 'expired') {
            abort(410, 'Recording has expired per retention policy.');
        }

        if ($recording->status === 'deleted') {
            abort(404, 'Recording has been deleted.');
        }

        abort_unless($recording->status === 'available', 409, "Recording is currently {$recording->status}.");

        $disk = $recording->storage_disk ?: 'local';
        abort_unless($recording->storage_key && Storage::disk($disk)->exists($recording->storage_key), 404, 'Recording file missing.');

        $rangeHeader = (string) $request->header('Range', '');
        if ($rangeHeader !== '' && preg_match('/bytes=(\d+)-(\d*)/i', $rangeHeader, $m)) {
            $start = (int) $m[1];
            $fileSize = (int) ($recording->file_size ?: Storage::disk($disk)->size($recording->storage_key));
            if ($fileSize > 0 && $start >= $fileSize) {
                return response('', 416, [
                    'Content-Range' => "bytes */{$fileSize}",
                    'Accept-Ranges' => 'bytes',
                    'Cache-Control' => 'private, no-store, max-age=0',
                ]);
            }
        }

        if ($rangeHeader === '' || str_starts_with($rangeHeader, 'bytes=0-')) {
            $this->audit->log(
                $request->user(),
                $mode === 'download' ? 'recording.downloaded' : 'recording.streamed',
                $recording,
                ['call_id' => $recording->call_id],
                $request
            );
        }

        $mime = $recording->mime_type ?: 'audio/mpeg';
        $ext = match ($mime) {
            'audio/wav', 'audio/x-wav' => 'wav',
            'audio/ogg' => 'ogg',
            'audio/mp4' => 'm4a',
            default => 'mp3',
        };
        $filename = "recording-{$recording->id}.{$ext}";
        $disposition = $mode === 'download'
            ? "attachment; filename=\"{$filename}\""
            : "inline; filename=\"{$filename}\"";

        $headers = [
            'Content-Type' => $mime,
            'Content-Disposition' => $disposition,
            'Accept-Ranges' => 'bytes',
            'Cache-Control' => 'private, no-store, max-age=0',
            'Pragma' => 'no-cache',
            'X-Content-Type-Options' => 'nosniff',
        ];

        // Use BinaryFileResponse for local private storage so HTTP Range / 206 / 416 / HEAD work natively
        if (config("filesystems.disks.{$disk}.driver") === 'local') {
            return response()->file(Storage::disk($disk)->path($recording->storage_key), $headers);
        }

        if ($mode === 'download') {
            return Storage::disk($disk)->download($recording->storage_key, $filename, $headers);
        }

        return Storage::disk($disk)->response($recording->storage_key, $filename, $headers);
    }
}
