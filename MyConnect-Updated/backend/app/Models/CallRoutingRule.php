<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CallRoutingRule extends Model
{
    protected $fillable = [
        'organization_id',
        'branch_id',
        'routing_type',
        'priority',
        'configuration',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'configuration' => 'array',
            'priority' => 'integer',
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
}
