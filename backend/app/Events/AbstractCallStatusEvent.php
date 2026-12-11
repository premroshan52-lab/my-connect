<?php

namespace App\Events;

use App\Models\Call;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

abstract class AbstractCallStatusEvent implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Call $call) {}

    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel("organization.{$this->call->organization_id}"),
            new PrivateChannel("branch.{$this->call->branch_id}"),
        ];

        if ($this->call->user_id) {
            $channels[] = new PrivateChannel("user.{$this->call->user_id}");
        }

        return $channels;
    }

    public function broadcastWith(): array
    {
        return [
            'callId' => (string) $this->call->id,
            'callRef' => $this->call->provider_call_id ?? ('MC-' . $this->call->id),
            'status' => $this->call->status,
            'direction' => $this->call->direction,
            'branchId' => (string) $this->call->branch_id,
            'userId' => $this->call->user_id ? (string) $this->call->user_id : null,
            'customerName' => $this->call->customer?->name ?? $this->call->to_number,
            'toNumber' => $this->call->to_number,
            'extensionNumber' => $this->call->extension?->extension_number,
            'answeredAt' => $this->call->answered_at?->toIso8601String(),
            'endedAt' => $this->call->ended_at?->toIso8601String(),
            'durationSeconds' => $this->call->duration_seconds,
            'failureReason' => $this->call->failure_reason,
            'isSimulated' => (bool) $this->call->is_simulated,
            'dispositionPending' => $this->call->status === 'completed' && ! $this->call->disposition()->exists(),
        ];
    }
}
