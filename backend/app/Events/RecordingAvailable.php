<?php

namespace App\Events;

use App\Models\CallRecording;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class RecordingAvailable implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public CallRecording $recording) {}

    public function broadcastOn(): array
    {
        // Only notify organization/branch admin channels; never broadcast to employee user channels
        return [
            new PrivateChannel("organization.{$this->recording->organization_id}"),
            new PrivateChannel("branch.{$this->recording->branch_id}"),
        ];
    }

    public function broadcastAs(): string
    {
        return 'RecordingAvailable';
    }

    public function broadcastWith(): array
    {
        return [
            'recordingId' => (string) $this->recording->id,
            'callId' => (string) $this->recording->call_id,
            'branchId' => (string) $this->recording->branch_id,
            'status' => $this->recording->status,
            'durationSeconds' => $this->recording->duration_seconds,
        ];
    }
}
