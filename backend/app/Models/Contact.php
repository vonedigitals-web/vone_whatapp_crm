<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Contact extends Model
{
    use HasFactory, SoftDeletes;

    protected $table = 'contacts';

    protected $fillable = [
        'tenant_id',
        'phone',
        'name',
        'email',
        'avatar_url',
        'is_opted_out',
        'opted_out_at',
        'last_contacted_at',
        'deleted_at',
        'tags',
        'custom_fields',
        'source',
        'opt_in_status',
        'opt_in_date',
        'opt_out_date',
        'last_message_at',
        'notes',
    ];

    protected $casts = [
        'is_opted_out' => 'boolean',
        'tags' => 'array',
        'custom_fields' => 'array',
        'opt_in_date' => 'datetime',
        'opt_out_date' => 'datetime',
        'opted_out_at' => 'datetime',
        'last_contacted_at' => 'datetime',
        'last_message_at' => 'datetime',
        'deleted_at' => 'datetime',
    ];

    protected static function boot(): void
    {
        parent::boot();
        static::addGlobalScope(new TenantScope);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class);
    }

    public function flowExecutions(): HasMany
    {
        return $this->hasMany(FlowExecution::class);
    }

    public function messages(): \Illuminate\Database\Eloquent\Relations\HasManyThrough
    {
        return $this->hasManyThrough(Message::class, Conversation::class);
    }
}
