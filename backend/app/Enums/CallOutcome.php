<?php

namespace App\Enums;

enum CallOutcome: string
{
    case Interested = 'interested';
    case NotInterested = 'not_interested';
    case NoAnswer = 'no_answer';
    case Busy = 'busy';
    case CallbackRequested = 'callback_requested';
    case FollowUpRequired = 'follow_up_required';
    case Converted = 'converted';
    case WrongNumber = 'wrong_number';
    case DoNotCall = 'do_not_call';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function mappedLeadStatus(): ?LeadStatus
    {
        return match ($this) {
            self::Interested => LeadStatus::Interested,
            self::CallbackRequested, self::FollowUpRequired => LeadStatus::FollowUp,
            self::Converted => LeadStatus::Converted,
            self::NotInterested, self::WrongNumber, self::DoNotCall => LeadStatus::Lost,
            self::NoAnswer, self::Busy => LeadStatus::Contacted,
        };
    }
}
