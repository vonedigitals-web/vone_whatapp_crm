<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Message extends Model
{
    use HasFactory;

    protected $table = 'messages';

    protected $fillable = [
        'conversation_id',
        'tenant_id',
        'wamid',
        'direction',
        'type',
        'content',
        'status',
        'failure_reason',
        'sender_type',
        'sender_id',
        'agent_id',
        'is_template',
        'template_name',
        'template_category',
        'cost',
        'sent_at',
        'delivered_at',
        'read_at',
    ];

    protected $casts = [
        'content' => 'array',
        'is_template' => 'boolean',
        'cost' => 'decimal:4',
        'sent_at' => 'datetime',
        'delivered_at' => 'datetime',
        'read_at' => 'datetime',
    ];

    protected static function boot(): void
    {
        parent::boot();
        static::addGlobalScope(new TenantScope);
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
