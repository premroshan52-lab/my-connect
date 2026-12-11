<?php

namespace App\Models;

use App\Models\Concerns\HasBranchScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Call extends Model
{
    use HasBranchScope, HasFactory;

    protected $fillable = [
        'organization_id',
        'branch_id',
        'user_id',
        'customer_id',
        'lead_id',
        'extension_id',
        'virtual_number_id',
        'provider_call_id',
        'direction',
        'from_number',
        'to_number',
        'status',
        'started_at',
        'answered_at',
        'ended_at',
        'duration_seconds',
        'total_duration_seconds',
        'recording_status',
        'recording_consent_acknowledged',
        'recording_consent_reference',
        'recording_consented_at',
        'failure_reason',
        'is_simulated',
    ];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'answered_at' => 'datetime',
            'ended_at' => 'datetime',
            'recording_consented_at' => 'datetime',
            'duration_seconds' => 'integer',
            'total_duration_seconds' => 'integer',
            'recording_consent_acknowledged' => 'boolean',
            'is_simulated' => 'boolean',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function lead(): BelongsTo
    {
        return $this->belongsTo(Lead::class);
    }

    public function extension(): BelongsTo
    {
        return $this->belongsTo(Extension::class);
    }

    public function virtualNumber(): BelongsTo
    {
        return $this->belongsTo(VirtualNumber::class);
    }

    public function recording(): HasOne
    {
        return $this->hasOne(CallRecording::class);
    }

    public function disposition(): HasOne
    {
        return $this->hasOne(CallDisposition::class);
    }
}
