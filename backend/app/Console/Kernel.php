<?php

namespace App\Console;

use App\Jobs\Admin\CalculateTenantMetrics;
use App\Jobs\Admin\CheckAbuseScores;
use App\Jobs\Admin\CleanupOldData;
use App\Jobs\Admin\CollectPlatformMetrics;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    protected function schedule(Schedule $schedule): void
    {
        $schedule->job(new CollectPlatformMetrics)
            ->everyTenMinutes()
            ->withoutOverlapping();

        $schedule->job(new CalculateTenantMetrics)
            ->dailyAt('00:30')
            ->timezone(config('app.timezone'))
            ->withoutOverlapping();

        $schedule->job(new CheckAbuseScores)
            ->hourly()
            ->withoutOverlapping();

        $schedule->job(new CleanupOldData)
            ->weekly()
            ->sundays()
            ->at('03:00')
            ->withoutOverlapping();
    }

    protected function commands(): void
    {
        $this->load(__DIR__ . '/Commands');

        require base_path('routes/console.php');
    }
}
