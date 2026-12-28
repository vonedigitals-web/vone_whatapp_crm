<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Contact;
use App\Models\Message;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $now = now();

        $activeTenants = Tenant::where('status', 'active')->count();
        $newSignupsThisMonth = Tenant::whereMonth('created_at', $now->month)
            ->whereYear('created_at', $now->year)
            ->count();

        $churned = Tenant::where('status', 'suspended')
            ->whereMonth('updated_at', $now->month)
            ->whereYear('updated_at', $now->year)
            ->count();

        $mrr = Tenant::where('status', 'active')
            ->whereHas('subscription', fn($q) => $q->where('status', 'active'))
            ->sum(DB::raw("(SELECT amount FROM subscriptions WHERE subscriptions.tenant_id = tenants.id AND status = 'active' LIMIT 1) / 12"));

        $arr = $mrr * 12;

        $pendingPayments = \App\Models\Invoice::where('status', 'pending')->count();

        $messagesToday = Message::whereDate('created_at', $now->toDateString())->count();

        $queueDepths = [];
        try {
            $queueDepths = [
                'high'   => (int) Redis::llen('queue:high'),
                'default'=> (int) Redis::llen('queue:default'),
                'low'    => (int) Redis::llen('queue:low'),
            ];
        } catch (\Exception $e) {
            $queueDepths = ['high' => 0, 'default' => 0, 'low' => 0];
        }

        $topTenants = Tenant::where('status', 'active')
            ->withCount([
                'messages as today_messages' => function ($q) use ($now) {
                    $q->whereDate('created_at', $now->toDateString());
                },
            ])
            ->orderByDesc('today_messages')
            ->take(10)
            ->get(['id', 'business_name', 'slug', 'today_messages']);

        $alerts = [];
        if ($queueDepths['default'] > 1000) {
            $alerts[] = ['type' => 'warning', 'message' => 'Default queue depth is high: ' . $queueDepths['default']];
        }
        if ($pendingPayments > 50) {
            $alerts[] = ['type' => 'danger', 'message' => $pendingPayments . ' pending invoices need attention.'];
        }

        return response()->json([
            'data' => [
                'activeTenants'       => $activeTenants,
                'newSignupsThisMonth' => $newSignupsThisMonth,
                'churned'             => $churned,
                'mrr'                 => round($mrr, 2),
                'arr'                 => round($arr, 2),
                'pendingPayments'     => $pendingPayments,
                'messagesToday'       => $messagesToday,
                'queueDepths'         => $queueDepths,
                'topTenants'          => $topTenants,
                'alerts'              => $alerts,
            ],
        ]);
    }
}
