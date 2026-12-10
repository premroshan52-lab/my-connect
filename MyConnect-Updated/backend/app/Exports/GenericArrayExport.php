<?php

namespace App\Exports;

use App\Support\CsvSanitizer;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithHeadings;

class GenericArrayExport implements FromArray, WithHeadings
{
    public function __construct(
        private readonly array $headings,
        private readonly array $rows,
    ) {}

    public function headings(): array
    {
        return array_map([CsvSanitizer::class, 'escapeCell'], $this->headings);
    }

    public function array(): array
    {
        return array_map(
            fn (array $row) => array_map([CsvSanitizer::class, 'escapeCell'], array_values($row)),
            $this->rows
        );
    }
}
