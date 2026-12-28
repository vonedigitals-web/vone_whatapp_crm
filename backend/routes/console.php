<?php

use Illuminate\Support\Facades\Schedule;

/*
|--------------------------------------------------------------------------
| Console & Scheduled Background Tasks (Hostinger & Shared Hosting Friendly)
|--------------------------------------------------------------------------
|
| These tasks run automatically whenever Hostinger's Cron Job triggers
| `php artisan schedule:run`.
|
*/

// 1. Process Background Jobs & Queues (WhatsApp messages, AI responses, webhook processing)
// --stop-when-empty runs until queue is empty or 50s max, ideal for Hostinger 1-minute crons without Supervisor!
Schedule::command('queue:work --stop-when-empty --max-time=50 --tries=3')
    ->everyMinute()
    ->withoutOverlapping(2);

// 2. Process Scheduled WhatsApp Broadcast Campaigns
Schedule::command('broadcast:process-scheduled')
    ->everyMinute()
    ->withoutOverlapping(2);

// 3. Daily WhatsApp WABA Health & Token Validation Check
Schedule::command('whatsapp:check-tokens')
    ->dailyAt('04:00');

// 4. Nightly Analytics Snapshot Engine
Schedule::command('analytics:snapshot')
    ->dailyAt('23:55');