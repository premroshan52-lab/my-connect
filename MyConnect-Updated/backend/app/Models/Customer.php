<?php

namespace App\Models;

use App\Models\Concerns\HasBranchScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Customer extends Model
{
    use HasBranchScope, HasFactory, SoftDeletes;

    protected $fillable = [
        'organization_id',
        'branch_id',
        'assigned_user_id',
        'name',
        'phone',
        'email',
        'company',
        'source',
        'status',
        'consent_status',
        'do_not_call',
        'last_contacted_at',
    ];

    protected function casts(): array
    {
        return [
            'do_not_call' => 'boolean',
            'last_contacted_at' => 'datetime',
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

    public function assignedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_user_id');
    }

    public function leads(): HasMany
    {
        return $this->hasMany(Lead::class);
    }

    public function notes(): HasMany
    {
        return $this->hasMany(CustomerNote::class)->latest();
    }

    public function calls(): HasMany
    {
        return $this->hasMany(Call::class)->latest('started_at');
    }

    public function followUps(): HasMany
    {
        return $this->hasMany(FollowUp::class)->latest('scheduled_at');
    }
}
