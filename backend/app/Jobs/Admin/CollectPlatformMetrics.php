<?php

namespace App\Jobs\Admin;

use App\Models\PlatformMetric;
use App\Services\Admin\PlatformMetricsService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class CollectPlatformMetrics implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        app()->make(PlatformMetricsService::class)->collect();
    }
}