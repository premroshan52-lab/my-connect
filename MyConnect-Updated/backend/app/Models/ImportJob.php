<?php

namespace App\Models;

use App\Models\Concerns\HasBranchScope;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ImportJob extends Model
{
    use HasBranchScope;

    protected $fillable = [
        'organization_id',
        'branch_id',
        'user_id',
        'filename',
        'storage_key',
        'status',
        'total_rows',
        'processed_rows',
        'created_rows',
        'duplicate_rows',
        'failed_rows',
        'column_mapping',
        'error_report_key',
        'summary',
    ];

    protected function casts(): array
    {
        return [
            'column_mapping' => 'array',
            'summary' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }
}
