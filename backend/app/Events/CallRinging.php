<?php

namespace App\Events;

class CallRinging extends AbstractCallStatusEvent
{
    public function broadcastAs(): string
    {
        return 'CallRinging';
    }
}
