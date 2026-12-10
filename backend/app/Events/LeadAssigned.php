<?php

namespace App\Events;

use App\Models\Lead;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class LeadAssigned implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public readonly Lead $lead) {}

    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel("organization.{$this->lead->organization_id}"),
            new PrivateChannel("branch.{$this->lead->branch_id}"),
        ];

        if ($this->lead->assigned_user_id) {
            $channels[] = new PrivateChannel("user.{$this->lead->assigned_user_id}");
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'LeadAssigned';
    }

    public function broadcastWith(): array
    {
        return [
            'lead_id' => (string) $this->lead->id,
            'title' => $this->lead->title,
            'branch_id' => (string) $this->lead->branch_id,
            'assigned_user_id' => $this->lead->assigned_user_id ? (string) $this->lead->assigned_user_id : null,
            'status' => $this->lead->status,
        ];
    }
}
