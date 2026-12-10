<?php

namespace App\Events;

class CallConnected extends AbstractCallStatusEvent
{
    public function broadcastAs(): string
    {
        return 'CallConnected';
    }
}
