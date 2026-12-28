<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PlatformMetric extends Model
{
    use HasFactory;

    protected $table = 'platform_metrics';

    public $timestamps = false;

    protected $fillable = [
        'recorded_at',
        'cpu_usage',
        'ram_usage',
        'disk_usage',
        'db_connections_active',
        'db_connections_max',
        'redis_memory_used_mb',
        'redis_memory_max_mb',
        'redis_keys',
        'queue_depth_inbound',
        'queue_depth_campaign',
        'queue_depth_ai',
        'queue_depth_failed',
        'meta_api_latency_ms',
        'openai_api_latency_ms',
        'webhook_error_rate',
        'active_websocket_connections',
        'total_tenants_active',
        'total_messages_today',
    ];

    protected $casts = [
        'recorded_at' => 'datetime',
        'cpu_usage' => 'decimal:2',
        'ram_usage' => 'decimal:2',
        'disk_usage' => 'decimal:2',
        'webhook_error_rate' => 'decimal:4',
    ];
}
