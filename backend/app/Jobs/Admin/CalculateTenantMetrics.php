<?php

namespace App\Jobs\Admin;

use App\Models\AnalyticsDaily;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Tenant;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class CalculateTenantMetrics implements ShouldQueue
{
    use Queueable;

    public function handle(): void
    {
        $yesterday = now()->subDay()->toDateString();

        Tenant::withoutGlobalScopes()
            ->where('status', '!=', 'cancelled')
            ->pluck('id')
            ->each(function (int $tenantId) use ($yesterday) {
                $this->calculateForTenant($tenantId, $yesterday);
            });
    }

    protected function calculateForTenant(int $tenantId, string $date): void
    {
        $query = fn ($model) => $model::withoutGlobalScopes()->where('tenant_id', $tenantId);

        $record = AnalyticsDaily::withoutGlobalScopes()
            ->firstOrNew(['tenant_id' => $tenantId, 'date' => $date]);

        $record->messages_sent = $query(Message::class)->where('direction', 'outbound')->whereDate('created_at', $date)->count();
        $record->messages_inbound = $query(Message::class)->where('direction', 'inbound')->whereDate('created_at', $date)->count();
        $record->messages_delivered = $query(Message::class)->where('status', 'delivered')->whereDate('created_at', $date)->count();
        $record->messages_read = $query(Message::class)->where('status', 'read')->whereDate('created_at', $date)->count();
        $record->messages_failed = $query(Message::class)->where('status', 'failed')->whereDate('created_at', $date)->count();
        $record->conversations_opened = $query(Conversation::class)->whereDate('created_at', $date)->count();
        $record->conversations_resolved = $query(Conversation::class)->where('status', 'resolved')->whereDate('updated_at', $date)->count();
        $record->cost_total = $query(Message::class)->whereDate('created_at', $date)->sum('cost');

        $record->save();
    }
}
