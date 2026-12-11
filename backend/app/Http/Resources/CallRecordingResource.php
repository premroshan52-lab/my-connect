<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\URL;

class CallRecordingResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $playbackUrl = URL::temporarySignedRoute(
            'recordings.stream',
            now()->addMinutes(10),
            ['recording' => $this->id, 'mode' => 'playback'],
            false
        );

        $downloadUrl = URL::temporarySignedRoute(
            'recordings.stream',
            now()->addMinutes(10),
            ['recording' => $this->id, 'mode' => 'download'],
            false
        );

        return [
            'id' => (string) $this->id,
            'callId' => (string) $this->call_id,
            'callRef' => $this->call?->provider_call_id ?? ('MC-' . $this->call_id),
            'branchId' => (string) $this->branch_id,
            'customerName' => $this->call?->customer?->name ?? $this->call?->to_number,
            'agentName' => $this->call?->user?->name,
            'extension' => $this->call?->extension?->extension_number,
            'provider' => $this->provider,
            'durationSeconds' => $this->duration_seconds,
            'fileSize' => $this->file_size,
            'mimeType' => $this->mime_type ?? 'audio/mpeg',
            'status' => $this->status,
            'failureReason' => $this->failure_reason,
            'consentReference' => $this->consent_reference,
            'recordedAt' => $this->recorded_at?->toIso8601String(),
            'expiresAt' => $this->expires_at?->toIso8601String(),
            'playbackUrl' => $this->status === 'available' ? $playbackUrl : null,
            'downloadUrl' => $this->status === 'available' ? $downloadUrl : null,
        ];
    }
}
