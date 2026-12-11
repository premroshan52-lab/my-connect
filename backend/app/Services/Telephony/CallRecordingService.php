<?php

namespace App\Services\Telephony;

use App\Jobs\DownloadCallRecordingJob;
use App\Models\Call;
use App\Models\CallRecording;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CallRecordingService
{
    public function isValidProviderRecordingUrl(string $url, string $providerKey = 'exotel'): bool
    {
        $parts = parse_url($url);
        if (! is_array($parts)) {
            return false;
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));

        if ($scheme !== 'https' || $host === '') {
            return false;
        }

        $allowedHosts = match ($providerKey) {
            'exotel' => config('telephony.exotel.allowed_recording_hosts', []),
            default => [],
        };

        $hostAllowed = false;
        foreach ($allowedHosts as $allowed) {
            $allowed = strtolower(trim((string) $allowed));
            if ($allowed !== '' && ($host === $allowed || str_ends_with($host, '.' . $allowed))) {
                $hostAllowed = true;
                break;
            }
        }

        if (! $hostAllowed) {
            return false;
        }

        // SSRF defense: reject private/reserved/loopback/link-local IPs
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            return filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false;
        }

        $ips = @gethostbynamel($host);
        if (is_array($ips) && $ips !== []) {
            foreach ($ips as $ip) {
                if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
                    return false;
                }
            }
        }

        return true;
    }

    public function queueProviderRecording(
        Call $call,
        string $providerKey,
        string $recordingUrl,
        ?string $providerRecordingId = null,
        int $durationSeconds = 0,
        ?string $consentReference = null
    ): ?CallRecording {
        if (! $this->isValidProviderRecordingUrl($recordingUrl, $providerKey)) {
            return null;
        }

        $recording = DB::transaction(function () use ($call, $providerKey, $providerRecordingId, $durationSeconds, $consentReference) {
            $existing = CallRecording::where('call_id', $call->id)->lockForUpdate()->first();
            if ($existing && $existing->status === 'available') {
                return $existing;
            }

            $record = CallRecording::updateOrCreate(
                ['call_id' => $call->id],
                [
                    'organization_id' => $call->organization_id,
                    'branch_id' => $call->branch_id,
                    'provider' => $providerKey,
                    'provider_recording_id' => $providerRecordingId ?: (string) $call->provider_call_id,
                    'storage_disk' => config('telephony.recording_disk', 'local'),
                    'storage_key' => $existing?->storage_key ?? '',
                    'duration_seconds' => $durationSeconds > 0 ? $durationSeconds : (int) $call->duration_seconds,
                    'status' => 'processing',
                    'failure_reason' => null,
                    'consent_reference' => $consentReference ?? $existing?->consent_reference,
                    'recorded_at' => $call->ended_at ?? now(),
                ]
            );

            $call->update(['recording_status' => 'processing']);

            return $record;
        });

        if ($recording->status === 'processing') {
            DownloadCallRecordingJob::dispatch($recording->id, $recordingUrl);
        }

        return $recording;
    }

    public function createMockRecordingForCall(Call $call): CallRecording
    {
        if ($call->recording()->exists()) {
            return $call->recording;
        }

        $disk = config('telephony.recording_disk', 'local');
        $storageKey = 'recordings/demo-synthetic-audio.wav';

        if (! Storage::disk($disk)->exists($storageKey)) {
            $sampleRate = 8000;
            $numSamples = $sampleRate * 2;
            $header = pack(
                'A4VA4A4VvvVVvvA4V',
                'RIFF',
                36 + $numSamples,
                'WAVE',
                'fmt ',
                16,
                1,
                1,
                $sampleRate,
                $sampleRate,
                1,
                8,
                'data',
                $numSamples
            );
            Storage::disk($disk)->put($storageKey, $header . str_repeat("\x80", $numSamples));
        }

        $retentionDays = max(1, (int) config('telephony.recording_retention_days', 30));

        $recording = CallRecording::create([
            'call_id' => $call->id,
            'organization_id' => $call->organization_id,
            'branch_id' => $call->branch_id,
            'provider' => 'mock',
            'provider_recording_id' => 'MOCK-REC-' . strtoupper(Str::random(8)),
            'storage_disk' => $disk,
            'storage_key' => $storageKey,
            'duration_seconds' => $call->duration_seconds,
            'file_size' => Storage::disk($disk)->size($storageKey),
            'mime_type' => 'audio/wav',
            'status' => 'available',
            'consent_reference' => 'DEV-SIMULATION',
            'recorded_at' => $call->ended_at ?? now(),
            'expires_at' => now()->addDays($retentionDays),
        ]);

        $call->update(['recording_status' => 'available']);

        return $recording;
    }
}
