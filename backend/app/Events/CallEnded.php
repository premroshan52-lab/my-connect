<?php

namespace App\Events;

class CallEnded extends AbstractCallStatusEvent
{
    public function broadcastAs(): string
    {
        return 'CallEnded';
    }
}
