<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WebhookEvent extends Model
{
    protected $fillable = [
        'provider',
        'external_event_id',
        'event_type',
        'sanitized_payload',
        'processing_status',
        'processed_at',
    ];

    protected function casts(): array
    {
        return [
            'sanitized_payload' => 'array',
            'processed_at' => 'datetime',
        ];
    }
}
