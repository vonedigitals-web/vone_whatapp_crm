<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Campaign;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;

class AnalyticsApiController extends Controller
{
    public function summary(): JsonResponse
    {
        $tenantId = $this->tenantId();

        $today = Message::where('tenant_id', $tenantId)
            ->whereDate('created_at', today())
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN direction = 'inbound' THEN 1 ELSE 0 END) as inbound,
                SUM(CASE WHEN direction = 'outbound' THEN 1 ELSE 0 END) as outbound,
                SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
                SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END) as read_count,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
            ")
            ->first();

        $sevenDays = Message::where('tenant_id', $tenantId)
            ->where('created_at', '>=', now()->subDays(7))
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN direction = 'inbound' THEN 1 ELSE 0 END) as inbound,
                SUM(CASE WHEN direction = 'outbound' THEN 1 ELSE 0 END) as outbound,
                SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) as delivered,
                SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END) as read_count,
                SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
            ")
            ->first();

        $dailyTrend = Message::where('tenant_id', $tenantId)
            ->where('created_at', '>=', now()->subDays(7))
            ->selectRaw("
                DATE(created_at) as date,
                COUNT(*) as total,
                SUM(CASE WHEN direction = 'inbound' THEN 1 ELSE 0 END) as inbound,
                SUM(CASE WHEN direction = 'outbound' THEN 1 ELSE 0 END) as outbound
            ")
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $campaignStats = Campaign::where('tenant_id', $tenantId)
            ->selectRaw("
                COUNT(*) as total_campaigns,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed,
                SUM(sent_count) as total_sent,
                SUM(delivered_count) as total_delivered,
                SUM(failed_count) as total_failed
            ")
            ->first();

        $aiMessages = Message::where('tenant_id', $tenantId)
            ->where('sender_type', 'bot')
            ->whereDate('created_at', today())
            ->count();

        $aiMessages7d = Message::where('tenant_id', $tenantId)
            ->where('sender_type', 'bot')
            ->where('created_at', '>=', now()->subDays(7))
            ->count();

        return response()->json([
            'data' => [
                'today' => [
                    'total' => (int) $today->total,
                    'inbound' => (int) $today->inbound,
                    'outbound' => (int) $today->outbound,
                    'delivered' => (int) $today->delivered,
                    'read' => (int) $today->read_count,
                    'failed' => (int) $today->failed,
                ],
                'seven_days' => [
                    'total' => (int) $sevenDays->total,
                    'inbound' => (int) $sevenDays->inbound,
                    'outbound' => (int) $sevenDays->outbound,
                    'delivered' => (int) $sevenDays->delivered,
                    'read' => (int) $sevenDays->read_count,
                    'failed' => (int) $sevenDays->failed,
                ],
                'daily_trend' => $dailyTrend,
                'campaigns' => [
                    'total' => (int) ($campaignStats->total_campaigns ?? 0),
                    'completed' => (int) ($campaignStats->completed ?? 0),
                    'total_sent' => (int) ($campaignStats->total_sent ?? 0),
                    'total_delivered' => (int) ($campaignStats->total_delivered ?? 0),
                    'total_failed' => (int) ($campaignStats->total_failed ?? 0),
                ],
                'ai_messages_today' => $aiMessages,
                'ai_messages_7d' => $aiMessages7d,
            ],
        ]);
    }

    public function tenantId(?\Illuminate\Http\Request $request = null): int
    {
        return parent::tenantId($request);
    }
}
