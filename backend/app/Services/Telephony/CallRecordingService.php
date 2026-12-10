<?php

namespace App\Services\Telephony;

use App\Models\Call;
use App\Models\CallRecording;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CallRecordingService
{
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

        $recording = CallRecording::create([
            'call_id' => $call->id,
            'organization_id' => $call->organization_id,
            'branch_id' => $call->branch_id,
            'provider_recording_id' => 'MOCK-REC-' . strtoupper(Str::random(8)),
            'storage_disk' => $disk,
            'storage_key' => $storageKey,
            'duration_seconds' => $call->duration_seconds,
            'file_size' => Storage::disk($disk)->size($storageKey),
            'status' => 'available',
            'recorded_at' => $call->ended_at ?? now(),
        ]);

        $call->update(['recording_status' => 'available']);

        return $recording;
    }
}
