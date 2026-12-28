<?php

namespace App\Models;

use App\Scopes\TenantScope;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DailyAnalyticsSnapshot extends Model
{
    use HasFactory;

    protected $table = 'daily_analytics_snapshot';

    protected $fillable = [
        'tenant_id',
        'snapshot_date',
        'messages_sent',
        'messages_delivered',
        'messages_read',
        'messages_failed',
        'avg_first_response_seconds',
        'new_conversations',
    ];

    protected $casts = [
        'snapshot_date'              => 'date',
        'messages_sent'              => 'integer',
        'messages_delivered'         => 'integer',
        'messages_read'              => 'integer',
        'messages_failed'            => 'integer',
        'avg_first_response_seconds' => 'integer',
        'new_conversations'          => 'integer',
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
