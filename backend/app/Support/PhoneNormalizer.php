<?php

namespace App\Support;

class PhoneNormalizer
{
    public static function normalize(?string $phone): string
    {
        if (! $phone) {
            return '';
        }

        $trimmed = trim($phone);
        $hasPlus = str_starts_with($trimmed, '+');
        $digits = preg_replace('/\D+/', '', $trimmed) ?? '';

        if ($digits === '') {
            return '';
        }

        return ($hasPlus ? '+' : '') . $digits;
    }

    public static function isValid(?string $phone): bool
    {
        $digits = preg_replace('/\D+/', '', (string) $phone) ?? '';
        $len = strlen($digits);

        return $len >= 7 && $len <= 15;
    }

    public static function matchKey(?string $phone): string
    {
        $digits = preg_replace('/\D+/', '', (string) $phone) ?? '';

        return strlen($digits) > 10 ? substr($digits, -10) : $digits;
    }
}
