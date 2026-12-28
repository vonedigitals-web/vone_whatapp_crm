<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformMetric;
use App\Services\Admin\PlatformMetricsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Redis;

class SystemApiController extends Controller
{
    public function health(PlatformMetricsService $metricsService): JsonResponse
    {
        $latestMetric = PlatformMetric::latest('recorded_at')->first();

        $queues = [
            'whatsapp' => $this->queueDepth('queues:whatsapp'),
            'campaigns' => $this->queueDepth('queues:campaigns'),
            'ai' => $this->queueDepth('queues:ai'),
        ];

        $integrations = $this->pingIntegrations();

        return response()->json([
            'data' => [
                'latest_metric' => $latestMetric,
                'queue_depths' => $queues,
                'integrations' => $integrations,
                'collected_at' => now()->toIso8601String(),
            ],
        ]);
    }

    protected function queueDepth(string $key): int
    {
        try {
            return (int) Redis::llen($key);
        } catch (\Throwable) {
            return 0;
        }
    }

    protected function pingIntegrations(): array
    {
        $results = [];

        $results['meta_graph'] = $this->pingUrl(
            config('whatsapp.graph_url', 'https://graph.facebook.com') . '/'
        );

        $results['openai'] = config('services.openai.key')
            ? $this->pingUrl('https://api.openai.com/v1/models', config('services.openai.key'))
            : ['status' => 'skipped', 'reason' => 'no_api_key'];

        $results['stripe'] = config('services.stripe.secret')
            ? $this->pingUrl('https://api.stripe.com/v1/balance', config('services.stripe.secret'), true)
            : ['status' => 'skipped', 'reason' => 'no_api_key'];

        return $results;
    }

    protected function pingUrl(string $url, ?string $token = null, bool $useBearer = false): array
    {
        try {
            $start = microtime(true);

            $request = Http::timeout(5);

            if ($token) {
                $request = $useBearer
                    ? $request->withToken($token)
                    : $request->withBasicAuth($token, '');
            }

            $response = $request->get($url);
            $latencyMs = (int) round((microtime(true) - $start) * 1000);

            return [
                'status' => $response->successful() ? 'healthy' : 'degraded',
                'status_code' => $response->status(),
                'latency_ms' => $latencyMs,
            ];
        } catch (\Throwable $e) {
            return [
                'status' => 'unreachable',
                'error' => $e->getMessage(),
            ];
        }
    }
}
