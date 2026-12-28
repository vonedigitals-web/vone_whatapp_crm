<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformMetric;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class SystemHealthController extends Controller
{
    public function health()
    {
        $latestMetrics = PlatformMetric::orderByDesc('id')->first();

        $integrationPings = [
            'whatsapp_api' => $this->ping(config('services.whatsapp.api_url', 'https://graph.facebook.com')),
            'database'     => $this->pingDatabase(),
            'redis'        => $this->pingRedis(),
        ];

        return response()->json([
            'data' => [
                'metrics'          => $latestMetrics,
                'integrations'     => $integrationPings,
                'php_version'      => PHP_VERSION,
                'laravel_version'  => app()->version(),
                'queue_connection' => config('queue.default'),
                'cache_driver'     => config('cache.default'),
                'disk_free_space'  => @disk_free_space('/') ? round(@disk_free_space('/') / 1073741824, 2) . ' GB' : 'N/A',
            ],
        ]);
    }

    public function metrics()
    {
        $metrics = PlatformMetric::orderByDesc('id')->take(20)->get();

        return response()->json([
            'data' => [
                'latest'  => $metrics->first(),
                'history' => $metrics,
                'system'  => [
                    'php_version'     => PHP_VERSION,
                    'laravel_version' => app()->version(),
                    'memory_usage'    => round(memory_get_usage(true) / 1048576, 2) . ' MB',
                    'disk_free_space' => @disk_free_space('/') ? round(@disk_free_space('/') / 1073741824, 2) . ' GB' : 'N/A',
                ],
            ],
        ]);
    }

    private function ping(string $url): array
    {
        try {
            $response = Http::timeout(5)->get($url);
            return [
                'status' => $response->successful() ? 'healthy' : 'error',
                'code'   => $response->status(),
            ];
        } catch (\Exception $e) {
            return [
                'status'  => 'unreachable',
                'message' => $e->getMessage(),
            ];
        }
    }

    private function pingDatabase(): array
    {
        try {
            \DB::connection()->getPdo();
            return ['status' => 'healthy'];
        } catch (\Exception $e) {
            return ['status' => 'error', 'message' => $e->getMessage()];
        }
    }

    private function pingRedis(): array
    {
        try {
            \Illuminate\Support\Facades\Redis::ping();
            return ['status' => 'healthy'];
        } catch (\Exception $e) {
            return ['status' => 'error', 'message' => $e->getMessage()];
        }
    }
}
