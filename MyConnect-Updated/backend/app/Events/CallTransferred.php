<?php

namespace App\Events;

class CallTransferred extends AbstractCallStatusEvent
{
    public function broadcastAs(): string
    {
        return 'CallTransferred';
    }
}
