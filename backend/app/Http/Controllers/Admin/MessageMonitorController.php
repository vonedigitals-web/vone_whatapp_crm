<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Message;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MessageMonitorController extends Controller
{
    public function live()
    {
        $messages = Message::with(['tenant:id,business_name,slug', 'conversation.contact:id,name,phone'])
            ->orderByDesc('created_at')
            ->take(50)
            ->get()
            ->map(function ($msg) {
                if (is_array($msg->content)) {
                    $msg->content = $msg->content['text'] ?? ($msg->content['message'] ?? (isset($msg->content['template_name']) ? ('[Template: ' . $msg->content['template_name'] . ']') : json_encode($msg->content)));
                }
                return $msg;
            });

        return response()->json(['data' => $messages]);
    }

    public function health()
    {
        $now = now();

        $overall = Message::select(
            DB::raw('COUNT(*) as total'),
            DB::raw("COALESCE(SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END), 0) as delivered"),
            DB::raw("COALESCE(SUM(CASE WHEN status = 'read' THEN 1 ELSE 0 END), 0) as read_count"),
            DB::raw("COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) as failed"),
            DB::raw("COALESCE(SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END), 0) as sent"),
            DB::raw("COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) as pending"),
            DB::raw("COALESCE(SUM(cost), 0) as total_cost"),
        )->whereDate('created_at', $now->toDateString())->first();

        $deliveryRate = $overall->total > 0
            ? round(($overall->delivered + $overall->read_count) / $overall->total * 100, 2)
            : 0;

        $byTenant = Tenant::select(
            'tenants.id',
            'tenants.business_name',
            DB::raw("(SELECT COUNT(*) FROM messages WHERE messages.tenant_id = tenants.id AND DATE(messages.created_at) = '{$now->toDateString()}') as today_total"),
            DB::raw("(SELECT COUNT(*) FROM messages WHERE messages.tenant_id = tenants.id AND DATE(messages.created_at) = '{$now->toDateString()}' AND status IN ('delivered','read')) as today_delivered"),
        )
            ->where('tenants.status', 'active')
            ->having('today_total', '>', 0)
            ->orderByDesc('today_total')
            ->take(20)
            ->get();

        return response()->json([
            'data' => [
                'overall' => [
                    'total'         => (int) $overall->total,
                    'delivered'     => (int) $overall->delivered,
                    'read'          => (int) $overall->read_count,
                    'failed'        => (int) $overall->failed,
                    'sent'          => (int) $overall->sent,
                    'pending'       => (int) $overall->pending,
                    'total_cost'    => (float) ($overall->total_cost ?? 0),
                    'delivery_rate' => (float) $deliveryRate,
                ],
                'by_tenant' => $byTenant,
            ],
        ]);
    }

    public function usage(Request $request)
    {
        $query = Tenant::select(
            'tenants.id',
            'tenants.business_name',
            'tenants.slug',
            DB::raw("(SELECT COUNT(*) FROM messages WHERE messages.tenant_id = tenants.id AND MONTH(messages.created_at) = MONTH(CURRENT_DATE()) AND YEAR(messages.created_at) = YEAR(CURRENT_DATE())) as monthly_messages"),
            DB::raw("(SELECT COUNT(*) FROM messages WHERE messages.tenant_id = tenants.id AND DATE(messages.created_at) = CURRENT_DATE()) as today_messages"),
            DB::raw("(SELECT COALESCE(SUM(cost), 0) FROM messages WHERE messages.tenant_id = tenants.id AND MONTH(messages.created_at) = MONTH(CURRENT_DATE()) AND YEAR(messages.created_at) = YEAR(CURRENT_DATE())) as monthly_cost"),
        );

        if ($request->filled('sort') && $request->sort === 'today') {
            $query->orderByDesc('today_messages');
        } else {
            $query->orderByDesc('monthly_messages');
        }

        $usage = $query->paginate($request->get('per_page', 25));

        return response()->json([
            'data' => $usage->items(),
            'meta' => [
                'current_page' => $usage->currentPage(),
                'last_page'    => $usage->lastPage(),
                'per_page'     => $usage->perPage(),
                'total'        => $usage->total(),
            ],
        ]);
    }
}
