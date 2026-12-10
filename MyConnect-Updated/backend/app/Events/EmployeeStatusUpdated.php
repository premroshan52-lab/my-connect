<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class EmployeeStatusUpdated implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly int $organizationId,
        public readonly ?int $branchId,
        public readonly int $userId,
        public readonly string $status,
        public readonly ?int $currentCallId = null,
    ) {}

    public function broadcastOn(): array
    {
        $channels = [new PrivateChannel("organization.{$this->organizationId}")];
        if ($this->branchId) {
            $channels[] = new PrivateChannel("branch.{$this->branchId}");
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'EmployeeStatusUpdated';
    }
}
