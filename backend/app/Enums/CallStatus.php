<?php

namespace App\Enums;

enum CallStatus: string
{
    case Initiated = 'initiated';
    case Connecting = 'connecting';
    case AgentRinging = 'agent_ringing';
    case AgentAnswered = 'agent_answered';
    case CustomerRinging = 'customer_ringing';
    case Ringing = 'ringing';
    case Connected = 'connected';
    case OnHold = 'on_hold';
    case Completed = 'completed';
    case Missed = 'missed';
    case Busy = 'busy';
    case NoAnswer = 'no_answer';
    case Failed = 'failed';
    case Cancelled = 'cancelled';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public static function activeValues(): array
    {
        return [
            self::Initiated->value,
            self::Connecting->value,
            self::AgentRinging->value,
            self::AgentAnswered->value,
            self::CustomerRinging->value,
            self::Ringing->value,
            self::Connected->value,
            self::OnHold->value,
        ];
    }

    public function isTerminal(): bool
    {
        return in_array($this, [
            self::Completed,
            self::Missed,
            self::Busy,
            self::NoAnswer,
            self::Failed,
            self::Cancelled,
        ], true);
    }

    public function canTransitionTo(self $next): bool
    {
        if ($this === $next) {
            return true;
        }

        if ($this->isTerminal()) {
            return false;
        }

        $terminalTargets = [
            self::Completed,
            self::Missed,
            self::Busy,
            self::NoAnswer,
            self::Failed,
            self::Cancelled,
        ];

        return match ($this) {
            self::Initiated => in_array($next, [
                self::Connecting,
                self::AgentRinging,
                self::AgentAnswered,
                self::CustomerRinging,
                self::Ringing,
                self::Connected,
                ...$terminalTargets,
            ], true),
            self::Connecting, self::AgentRinging => in_array($next, [
                self::AgentAnswered,
                self::CustomerRinging,
                self::Ringing,
                self::Connected,
                ...$terminalTargets,
            ], true),
            self::AgentAnswered, self::CustomerRinging, self::Ringing => in_array($next, [
                self::CustomerRinging,
                self::Connected,
                ...$terminalTargets,
            ], true),
            self::Connected => in_array($next, [
                self::OnHold,
                self::Completed,
                self::NoAnswer,
                self::Busy,
                self::Missed,
                self::Cancelled,
                self::Failed,
            ], true),
            self::OnHold => in_array($next, [
                self::Connected,
                self::Completed,
                self::NoAnswer,
                self::Busy,
                self::Missed,
                self::Cancelled,
                self::Failed,
            ], true),
            default => false,
        };
    }
}
