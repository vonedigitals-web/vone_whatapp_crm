<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;
        $today = now()->toDateString();

        $todayMessages = Message::where('tenant_id', $tenantId)
            ->whereDate('created_at', $today)
            ->count();

        $openConversations = Conversation::where('tenant_id', $tenantId)
            ->where('status', 'open')
            ->count();

        $newContacts = Contact::where('tenant_id', $tenantId)
            ->whereDate('created_at', $today)
            ->count();

        $avgResponseTime = Message::where('tenant_id', $tenantId)
            ->where('direction', 'outgoing')
            ->where('created_at', '>=', now()->subHours(24))
            ->selectRaw('AVG(TIMESTAMPDIFF(SECOND, messages.created_at, messages.sent_at)) as avg_seconds')
            ->value('avg_seconds');

        $messageVolume = Message::where('tenant_id', $tenantId)
            ->where('created_at', '>=', now()->subDays(7)->startOfDay())
            ->select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('COUNT(*) as total'),
                DB::raw("SUM(CASE WHEN direction = 'incoming' THEN 1 ELSE 0 END) as incoming"),
                DB::raw("SUM(CASE WHEN direction = 'outgoing' THEN 1 ELSE 0 END) as outgoing"),
            )
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $conversationStatuses = Conversation::where('tenant_id', $tenantId)
            ->select('status', DB::raw('COUNT(*) as count'))
            ->groupBy('status')
            ->pluck('count', 'status');

        return response()->json([
            'data' => [
                'kpis' => [
                    'todayMessages'     => $todayMessages,
                    'openConversations' => $openConversations,
                    'newContacts'       => $newContacts,
                    'avgResponseTime'   => $avgResponseTime ? round($avgResponseTime) . 's' : 'N/A',
                ],
                'charts' => [
                    'messageVolume' => $messageVolume,
                ],
                'conversationStatuses' => $conversationStatuses,
            ],
        ]);
    }
}
