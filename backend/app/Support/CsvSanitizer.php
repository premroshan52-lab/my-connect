<?php

namespace App\Support;

class CsvSanitizer
{
    /**
     * Neutralize Excel/CSV formula injection payloads (=, +, -, @, tab, CR).
     */
    public static function escapeCell(mixed $value): string
    {
        $str = (string) ($value ?? '');
        if ($str === '') {
            return '';
        }

        if (preg_match('/^[=+\-@\t\r]/', $str) === 1) {
            return "'" . $str;
        }

        return $str;
    }
}
