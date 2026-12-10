<?php

namespace App\Events;

use App\Models\Call;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class CallIncoming implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Call $call) {}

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

    public function broadcastAs(): string
    {
        return 'CallIncoming';
    }

    public function broadcastWith(): array
    {
        return [
            'callId' => (string) $this->call->id,
            'callRef' => $this->call->provider_call_id ?? ('MC-' . $this->call->id),
            'leadId' => $this->call->lead_id ? (string) $this->call->lead_id : null,
            'customerName' => $this->call->customer?->name ?? 'Inbound Caller',
            'company' => $this->call->customer?->company,
            'phone' => $this->call->from_number,
            'branchId' => (string) $this->call->branch_id,
            'extension' => $this->call->extension?->extension_number ?? '000',
            'isSimulated' => (bool) $this->call->is_simulated,
        ];
    }
}
