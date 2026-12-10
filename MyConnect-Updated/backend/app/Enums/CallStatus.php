<?php

namespace App\Enums;

enum CallStatus: string
{
    case Initiated = 'initiated';
    case Connecting = 'connecting';
    case Ringing = 'ringing';
    case Connected = 'connected';
    case OnHold = 'on_hold';
    case Completed = 'completed';
    case Missed = 'missed';
    case Failed = 'failed';
    case Cancelled = 'cancelled';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function isTerminal(): bool
    {
        return in_array($this, [self::Completed, self::Missed, self::Failed, self::Cancelled], true);
    }

    public function canTransitionTo(self $next): bool
    {
        if ($this === $next) {
            return true;
        }

        return match ($this) {
            self::Initiated => in_array($next, [self::Connecting, self::Ringing, self::Connected, self::Failed, self::Cancelled], true),
            self::Connecting => in_array($next, [self::Ringing, self::Connected, self::Completed, self::Missed, self::Failed, self::Cancelled], true),
            self::Ringing => in_array($next, [self::Connected, self::Completed, self::Missed, self::Failed, self::Cancelled], true),
            self::Connected => in_array($next, [self::OnHold, self::Completed, self::Failed], true),
            self::OnHold => in_array($next, [self::Connected, self::Completed, self::Failed], true),
            self::Completed, self::Missed, self::Failed, self::Cancelled => false,
        };
    }
}
