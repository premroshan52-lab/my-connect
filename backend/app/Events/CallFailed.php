<?php

namespace App\Events;

class CallFailed extends AbstractCallStatusEvent
{
    public function broadcastAs(): string
    {
        return 'CallFailed';
    }
}
