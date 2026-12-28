<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use App\Http\Controllers\Api\Tenant\BroadcastModuleApiController;
use Illuminate\Http\Request;

class ProcessScheduledBroadcasts extends Command
{
    protected $signature = 'broadcast:process-scheduled';
    protected $description = 'Find and launch scheduled WhatsApp broadcasts ready to send';

    public function handle(): int
    {
        $now = now();
        $dueBroadcasts = DB::table('broadcasts')
            ->where('status', 'scheduled')
            ->whereNotNull('scheduled_at')
            ->where('scheduled_at', '<=', $now)
            ->get();

        if ($dueBroadcasts->isEmpty()) {
            $this->line('No scheduled broadcasts due.');
            return Command::SUCCESS;
        }

        $controller = new BroadcastModuleApiController();

        foreach ($dueBroadcasts as $broadcast) {
            $this->info("Launching scheduled broadcast ID: {$broadcast->id} for Tenant: {$broadcast->tenant_id}");

            // Create synthetic request for the controller
            $request = new Request();
            $request->attributes->set('tenant_id', $broadcast->tenant_id);

            try {
                $controller->sendNow($request, (int) $broadcast->id);
                $this->info("Broadcast #{$broadcast->id} successfully queued for dispatch.");
            } catch (\Throwable $e) {
                $this->error("Failed to launch broadcast #{$broadcast->id}: " . $e->getMessage());
            }
        }

        return Command::SUCCESS;
    }
}
