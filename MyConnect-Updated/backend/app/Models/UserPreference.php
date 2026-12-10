<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserPreference extends Model
{
    protected $fillable = [
        'user_id',
        'theme',
        'accent',
        'density',
        'animation_intensity',
        'reduced_motion',
        'use_system_theme',
        'sidebar_expanded',
        'timezone',
        'notification_preferences',
        'dashboard_preferences',
    ];

    protected function casts(): array
    {
        return [
            'reduced_motion' => 'boolean',
            'use_system_theme' => 'boolean',
            'sidebar_expanded' => 'boolean',
            'notification_preferences' => 'array',
            'dashboard_preferences' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
