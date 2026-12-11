<?php

namespace App\Models;

use App\Models\Concerns\HasBranchScope;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CallRecording extends Model
{
    use HasBranchScope;

    protected $fillable = [
        'call_id',
        'organization_id',
        'branch_id',
        'provider',
        'provider_recording_id',
        'storage_disk',
        'storage_key',
        'duration_seconds',
        'file_size',
        'mime_type',
        'status',
        'failure_reason',
        'consent_reference',
        'recorded_at',
        'expires_at',
    ];

    protected $hidden = [
        'storage_key',
        'provider_recording_id',
    ];

    protected function casts(): array
    {
        return [
            'duration_seconds' => 'integer',
            'file_size' => 'integer',
            'recorded_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function call(): BelongsTo
    {
        return $this->belongsTo(Call::class);
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }
}
