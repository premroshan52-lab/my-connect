<?php

namespace App\Enums;

enum VirtualNumberPurpose: string
{
    case Incoming = 'incoming';
    case Outgoing = 'outgoing';

    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
