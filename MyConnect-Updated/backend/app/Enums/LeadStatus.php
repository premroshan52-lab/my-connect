<?php

namespace App\Enums;

enum LeadStatus: string
{
    case New = 'new';
    case Assigned = 'assigned';
    case Contacted = 'contacted';
    case Interested = 'interested';
    case FollowUp = 'follow_up';
    case Negotiation = 'negotiation';
    case Converted = 'converted';
    case Lost = 'lost';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function canTransitionTo(self $next): bool
    {
        if ($this === $next) {
            return true;
        }

        return match ($this) {
            self::New => in_array($next, [self::Assigned, self::Contacted, self::Interested, self::FollowUp, self::Lost], true),
            self::Assigned => in_array($next, [self::Contacted, self::Interested, self::FollowUp, self::Negotiation, self::Converted, self::Lost], true),
            self::Contacted => in_array($next, [self::Interested, self::FollowUp, self::Negotiation, self::Converted, self::Lost], true),
            self::Interested => in_array($next, [self::FollowUp, self::Negotiation, self::Converted, self::Lost], true),
            self::FollowUp => in_array($next, [self::Contacted, self::Interested, self::Negotiation, self::Converted, self::Lost], true),
            self::Negotiation => in_array($next, [self::FollowUp, self::Converted, self::Lost], true),
            self::Converted => in_array($next, [self::FollowUp], true),
            self::Lost => in_array($next, [self::New, self::Assigned, self::FollowUp], true),
        };
    }
}
