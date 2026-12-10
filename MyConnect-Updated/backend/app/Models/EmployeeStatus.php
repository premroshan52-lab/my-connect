<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EmployeeStatus extends Model
{
    protected $fillable = [
        'user_id',
        'organization_id',
        'branch_id',
        'status',
        'current_call_id',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function currentCall(): BelongsTo
    {
        return $this->belongsTo(Call::class, 'current_call_id');
    }
}
