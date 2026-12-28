<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory;

    protected $table = 'users';

    protected $fillable = [
        'tenant_id',
        'name',
        'email',
        'password',
        'password_hash',
        'role',
        'avatar_url',
        'is_online',
        'is_active',
        'max_concurrent_chats',
        'working_hours',
        'two_factor_enabled',
        'two_factor_secret',
    ];

    public function getAuthPasswordName(): string
    {
        return 'password_hash';
    }

    public function getAuthPassword(): string
    {
        return (string) $this->password_hash;
    }

    protected $hidden = [
        'password_hash',
        'remember_token',
        'two_factor_secret',
    ];

    protected $casts = [
        'working_hours' => 'array',
        'is_online' => 'boolean',
        'is_active' => 'boolean',
        'password_hash' => 'hashed',
    ];

    protected static function boot(): void
    {
        parent::boot();
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    public function assignedConversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'assigned_agent_id');
    }

    public function conversations(): HasMany
    {
        return $this->hasMany(Conversation::class, 'assigned_agent_id');
    }

    public function internalNotes(): HasMany
    {
        return $this->hasMany(InternalNote::class, 'agent_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }
}
