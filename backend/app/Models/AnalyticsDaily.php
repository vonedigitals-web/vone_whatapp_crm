<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AnalyticsDaily extends Model
{
    use HasFactory;

    protected $table = 'analytics_daily';

    protected $fillable = [
        'tenant_id',
        'date',
        'messages_sent',
        'messages_delivered',
        'messages_read',
        'messages_failed',
        'messages_inbound',
        'new_contacts',
        'conversations_opened',
        'conversations_resolved',
        'avg_first_reply_seconds',
        'avg_resolution_seconds',
        'campaign_count',
        'cost_total',
        'ai_messages',
        'ai_handoffs',
        'templates_used',
        'contacts_added',
    ];

    protected $casts = [
        'date' => 'date',
        'cost_total' => 'decimal:4',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
