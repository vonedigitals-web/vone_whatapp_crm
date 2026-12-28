<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\Route;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: base_path('routes/web.php'),
        api: base_path('routes/api.php'),
        commands: base_path('routes/console.php'),
        channels: base_path('routes/channels.php'),
        health: '/up',
        then: function () {
            Route::middleware('web')
                ->prefix('admin')
                ->group(base_path('routes/admin.php'));

            Route::middleware('web')
                ->group(base_path('routes/tenant.php'));

            Route::middleware('web')
                ->group(base_path('routes/webhooks.php'));
        }
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->statefulApi();

        $middleware->validateCsrfTokens(except: [
            'webhook/*',
            'api/*',
        ]);

        $middleware->alias([
            'admin.auth'     => \App\Http\Middleware\Admin\EnsureAdminAuthenticated::class,
            'admin.api'      => \App\Http\Middleware\Admin\EnsureAdminApi::class,
            'admin.audit'    => \App\Http\Middleware\Admin\AuditAdminAction::class,
            'admin.rateLimit'=> \App\Http\Middleware\Admin\AdminRateLimiter::class,
            'tenant.auth'    => \App\Http\Middleware\Tenant\EnsureTenantAuthenticated::class,
            'tenant.resolve' => \App\Http\Middleware\Tenant\ResolveTenant::class,
        ]);

        $middleware->web(append: [
            \App\Http\Middleware\Tenant\ResolveTenant::class,
        ]);
    })
    ->withSchedule(function (Illuminate\Console\Scheduling\Schedule $schedule) {
        $schedule->job(new \App\Jobs\Admin\CollectPlatformMetrics)
            ->everyTenMinutes()
            ->withoutOverlapping();

        $schedule->job(new \App\Jobs\Admin\CalculateTenantMetrics)
            ->dailyAt('00:30')
            ->timezone(config('app.timezone'))
            ->withoutOverlapping();

        $schedule->job(new \App\Jobs\Admin\CheckAbuseScores)
            ->hourly()
            ->withoutOverlapping();

        $schedule->job(new \App\Jobs\Admin\CleanupOldData)
            ->weekly()
            ->sundays()
            ->at('03:00')
            ->withoutOverlapping();
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(function (\Illuminate\Http\Request $request, \Throwable $e) {
            return $request->is('api/*') || $request->isJson();
        });
    })->create();
