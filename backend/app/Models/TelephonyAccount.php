<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TelephonyAccount extends Model
{
    protected $fillable = [
        'organization_id',
        'provider',
        'account_reference',
        'encrypted_credentials',
        'status',
        'last_health_check_at',
    ];

    protected $hidden = [
        'encrypted_credentials',
    ];

    protected function casts(): array
    {
        return [
            'encrypted_credentials' => 'encrypted:array',
            'last_health_check_at' => 'datetime',
        ];
    }

    public function organization(): BelongsTo
    {
        return $this->belongsTo(Organization::class);
    }

    public function virtualNumbers(): HasMany
    {
        return $this->hasMany(VirtualNumber::class);
    }
}
