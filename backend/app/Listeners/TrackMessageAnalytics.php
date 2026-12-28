<?php

namespace App\Listeners;

use App\Events\MessageReceived;
use App\Events\MessageSent;
use App\Models\AnalyticsDaily;
use Illuminate\Support\Facades\DB;

class TrackMessageAnalytics
{
    public function handle(MessageReceived|MessageSent $event): void
    {
        $record = AnalyticsDaily::withoutGlobalScopes()
            ->firstOrNew([
                'tenant_id' => $this->resolveTenantId($event),
                'date' => now()->toDateString(),
            ]);

        if (! $record->exists) {
            $record->fill([
                'messages_sent' => 0,
                'messages_delivered' => 0,
                'messages_read' => 0,
                'messages_failed' => 0,
                'messages_inbound' => 0,
                'new_contacts' => 0,
                'conversations_opened' => 0,
                'conversations_resolved' => 0,
                'campaign_count' => 0,
                'cost_total' => 0,
                'ai_messages' => 0,
                'ai_handoffs' => 0,
                'templates_used' => 0,
                'contacts_added' => 0,
            ]);
        }

        if ($event instanceof MessageReceived) {
            $record->messages_inbound = DB::raw('messages_inbound + 1');
        } elseif ($event instanceof MessageSent) {
            $record->messages_sent = DB::raw('messages_sent + 1');
        }

        $record->save();
    }

    protected function resolveTenantId(MessageReceived|MessageSent $event): int
    {
        return $event->tenantId;
    }
}
