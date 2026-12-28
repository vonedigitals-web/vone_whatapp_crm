<?php

namespace App\Jobs\Admin;

use App\Models\AbuseScore;
use App\Models\AuditLog;
use App\Models\ImpersonationLog;
use App\Models\PlatformMetric;
use App\Models\WebhookEvent;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class CleanupOldData implements ShouldQueue
{
    use Queueable;

    protected const RETENTION_DAYS = 90;

    public function handle(): void
    {
        $cutoff = now()->subDays(self::RETENTION_DAYS);

        PlatformMetric::query()->where('recorded_at', '<', $cutoff)->delete();
        WebhookEvent::query()->where('created_at', '<', $cutoff)->delete();
        AuditLog::query()->where('created_at', '<', $cutoff)->delete();
        ImpersonationLog::query()->where('started_at', '<', $cutoff)->delete();
        AbuseScore::query()->where('updated_at', '<', $cutoff)->delete();
    }
}
