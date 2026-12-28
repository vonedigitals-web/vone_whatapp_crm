<?php

namespace App\Services\Admin;

use App\Models\PlatformMetric;
use App\Models\Tenant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class PlatformMetricsService
{
    /**
     * Collect a snapshot of platform health.
     */
    public function collect(): PlatformMetric
    {
        $metric = PlatformMetric::create([
            'cpu_usage' => $this->cpuUsage(),
            'ram_usage' => $this->ramUsage(),
            'disk_usage' => $this->diskUsage(),
            'db_connections_active' => $this->dbConnections(),
            'queue_depth_inbound' => $this->queueSize('inbound'),
            'queue_depth_campaign' => $this->queueSize('campaign'),
            'queue_depth_ai' => $this->queueSize('ai'),
            'queue_depth_failed' => $this->failedQueueDepth(),
            'redis_memory_used_mb' => $this->redisMemoryUsed(),
            'redis_keys' => $this->redisKeys(),
            'meta_api_latency_ms' => $this->metaApiLatency(),
            'openai_api_latency_ms' => $this->openaiApiLatency(),
            'active_websocket_connections' => $this->activeWebSocketConnections(),
            'total_tenants_active' => $this->activeTenants(),
            'total_messages_today' => $this->messagesToday(),
        ]);

        return $metric;
    }

    protected function cpuUsage(): ?float
    {
        if (!function_exists('sys_getloadavg')) {
            return null;
        }
        $load = sys_getloadavg();
        return $load[0] ?? null;
    }

    protected function ramUsage(): ?float
    {
        if (PHP_OS_FAMILY === 'Windows') {
            return null;
        }
        $memInfo = @file('/proc/meminfo');
        if (!$memInfo) {
            return null;
        }
        $total = $free = 0;
        foreach ($memInfo as $line) {
            if (preg_match('/^MemTotal:\s+(\d+)/', $line, $m)) $total = (int) $m[1];
            if (preg_match('/^MemAvailable:\s+(\d+)/', $line, $m)) $free = (int) $m[1];
        }
        return $total > 0 ? round(((($total - $free)) / $total) * 100, 2) : null;
    }

    protected function diskUsage(): ?float
    {
        $free = @disk_free_space(base_path());
        $total = @disk_total_space(base_path());
        if ($free === false || $total === false || $total === 0) {
            return null;
        }
        return round((($total - $free) / $total) * 100, 2);
    }

    protected function dbConnections(): ?int
    {
        try {
            return (int) DB::selectOne('SHOW STATUS WHERE Variable_name = "Threads_connected"')->Value ?? null;
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function queueSize(string $connection): int
    {
        $name = match ($connection) {
            'campaign' => 'campaigns',
            'ai' => 'ai',
            'inbound' => 'whatsapp',
            default => 'default',
        };

        try {
            $len = Redis::llen('queues:' . $name);
            return (int) ($len ?? 0);
        } catch (\Throwable $e) {
            return 0;
        }
    }

    protected function failedQueueDepth(): int
    {
        try {
            $keys = Redis::keys('horizon:failed:*');
            return is_array($keys) ? count($keys) : 0;
        } catch (\Throwable $e) {
            return 0;
        }
    }

    protected function redisMemoryUsed(): ?int
    {
        try {
            $info = Redis::info('memory');
            return (int) trim(str_replace('used_memory:', '', $info['used_memory'] ?? '0')) / 1024 / 1024;
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function redisKeys(): ?int
    {
        try {
            return (int) Redis::dbsize();
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function metaApiLatency(): ?int
    {
        $start = microtime(true);
        try {
            Http::timeout(3)->get(config('whatsapp.graph_url') . '/');
            return (int) round((microtime(true) - $start) * 1000);
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function openaiApiLatency(): ?int
    {
        if (!config('services.openai.key')) {
            return null;
        }
        $start = microtime(true);
        try {
            Http::withToken(config('services.openai.key'))
                ->timeout(3)
                ->get('https://api.openai.com/v1/models');
            return (int) round((microtime(true) - $start) * 1000);
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function activeWebSocketConnections(): ?int
    {
        // When using Laravel Reverb you can query its Redis channel stats.
        try {
            return (int) Redis::get('reverb:connections') ?? null;
        } catch (\Throwable $e) {
            return null;
        }
    }

    protected function activeTenants(): int
    {
        return Tenant::where('status', 'active')->count();
    }

    protected function messagesToday(): int
    {
        return (int) DB::table('messages')->whereDate('created_at', today())->count();
    }
}