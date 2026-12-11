<?php

namespace App\Jobs;

use App\Events\RecordingAvailable;
use App\Models\CallRecording;
use App\Models\TelephonyAccount;
use App\Services\Audit\AuditService;
use App\Services\Telephony\CallRecordingService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class DownloadCallRecordingJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public int $timeout = 60;

    public function __construct(
        public readonly int $recordingId,
        public readonly string $recordingUrl,
    ) {}

    /** @return array<int, int> */
    public function backoff(): array
    {
        return [15, 60, 180];
    }

    public function handle(CallRecordingService $recordings, AuditService $audit): void
    {
        $recording = CallRecording::with('call')->find($this->recordingId);
        if (! $recording || ! $recording->call) {
            return;
        }

        if ($recording->status === 'available' && $recording->storage_key) {
            return;
        }

        $providerKey = $recording->provider ?: 'exotel';
        if (! $recordings->isValidProviderRecordingUrl($this->recordingUrl, $providerKey)) {
            throw new RuntimeException('Rejected recording URL: failed SSRF or host allowlist validation.');
        }

        $host = strtolower((string) parse_url($this->recordingUrl, PHP_URL_HOST));
        $request = Http::withOptions(['allow_redirects' => false])->timeout(45);

        if ($providerKey === 'exotel' && str_ends_with($host, 'exotel.com')) {
            $account = TelephonyAccount::where('organization_id', $recording->organization_id)->first();
            $creds = $account?->encrypted_credentials ?? [];
            $apiKey = $creds['api_key'] ?? config('telephony.exotel.api_key');
            $apiToken = $creds['api_token'] ?? config('telephony.exotel.api_token');
            if ($apiKey && $apiToken) {
                $request = $request->withBasicAuth($apiKey, $apiToken);
            }
        }

        $response = $request->get($this->recordingUrl);
        if (! $response->successful()) {
            throw new RuntimeException("Provider returned HTTP {$response->status()} while fetching recording.");
        }

        $body = $response->body();
        $maxBytes = (int) config('telephony.recording_max_bytes', 52_428_800);
        $size = strlen($body);

        if ($size === 0 || $size > $maxBytes) {
            throw new RuntimeException("Invalid recording file size ({$size} bytes).");
        }

        $contentType = strtolower(trim(explode(';', (string) $response->header('Content-Type'))[0]));
        $ext = $this->resolveAudioExtension($contentType, $body);
        if (! $ext) {
            throw new RuntimeException("Unsupported recording MIME type: {$contentType}");
        }

        $mimeType = match ($ext) {
            'wav' => 'audio/wav',
            'ogg' => 'audio/ogg',
            'm4a' => 'audio/mp4',
            default => 'audio/mpeg',
        };

        $disk = (string) config('telephony.recording_disk', 'local');
        $storageKey = sprintf(
            'recordings/%d/%d/%d.%s',
            $recording->organization_id,
            $recording->branch_id,
            $recording->call_id,
            $ext
        );

        Storage::disk($disk)->put($storageKey, $body, ['visibility' => 'private']);

        if (config("filesystems.disks.{$disk}.driver") === 'local') {
            $fullPath = Storage::disk($disk)->path($storageKey);
            @chmod(dirname($fullPath), 0775);
            @chmod($fullPath, 0644);
            @chown($fullPath, 'www-data');
            @chgrp($fullPath, 'www-data');
        }

        $retentionDays = max(1, (int) config('telephony.recording_retention_days', 30));

        $recording->update([
            'storage_disk' => $disk,
            'storage_key' => $storageKey,
            'file_size' => $size,
            'mime_type' => $mimeType,
            'status' => 'available',
            'failure_reason' => null,
            'recorded_at' => $recording->recorded_at ?? $recording->call->ended_at ?? now(),
            'expires_at' => now()->addDays($retentionDays),
        ]);

        $recording->call->update(['recording_status' => 'available']);

        $audit->log(null, 'recording.stored', $recording, [
            'call_id' => $recording->call_id,
            'disk' => $disk,
            'file_size' => $size,
        ]);

        event(new RecordingAvailable($recording->fresh()));
    }

    public function failed(Throwable $exception): void
    {
        $recording = CallRecording::with('call')->find($this->recordingId);
        if (! $recording) {
            return;
        }

        $recording->update([
            'status' => 'failed',
            'failure_reason' => Str::limit($exception->getMessage(), 240),
        ]);

        if ($recording->call) {
            $recording->call->update(['recording_status' => 'failed']);
        }
    }

    private function resolveAudioExtension(string $contentType, string $body): ?string
    {
        return match ($contentType) {
            'audio/mpeg', 'audio/mp3' => 'mp3',
            'audio/wav', 'audio/x-wav', 'audio/wave' => 'wav',
            'audio/ogg' => 'ogg',
            'audio/mp4', 'audio/x-m4a' => 'm4a',
            'application/octet-stream', '' => match (true) {
                str_starts_with($body, 'RIFF') && substr($body, 8, 4) === 'WAVE' => 'wav',
                str_starts_with($body, 'ID3') || (strlen($body) > 2 && ord($body[0]) === 0xFF && (ord($body[1]) & 0xE0) === 0xE0) => 'mp3',
                str_starts_with($body, 'OggS') => 'ogg',
                default => null,
            },
            default => null,
        };
    }
}
