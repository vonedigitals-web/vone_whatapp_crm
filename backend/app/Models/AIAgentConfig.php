<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AIAgentConfig extends Model
{
    use HasFactory;

    protected $table = 'ai_agent_configs';

    protected $fillable = [
        'tenant_id',
        'is_enabled',
        'system_prompt',
        'business_context',
        'ai_provider',
        'model',
        'temperature',
        'max_tokens',
        'confidence_threshold',
        'max_context_messages',
        'context_window',
        'knowledge_base',
        'language_override',
        'handoff_message',
        'welcome_image_url',
        'auto_reply_image_url',
        'auto_reply_image_mode',
        'auto_reply_template_id',
        'auto_handoff_keywords',
        'monthly_cost',
        'messages_used',
    ];

    protected $casts = [
        'is_enabled'            => 'boolean',
        'temperature'           => 'decimal:2',
        'confidence_threshold'  => 'decimal:2',
        'auto_handoff_keywords' => 'array',
        'max_context_messages'  => 'integer',
        'monthly_cost'          => 'decimal:2',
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
}
