<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Tenant;
use App\Models\Subscription;
use App\Models\Invoice;
use App\Models\Message;
use App\Models\Campaign;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardApiController extends Controller
{
    public function stats(Request $request): JsonResponse
    {
        $today = today();
        $monthStart = now()->startOfMonth();

        // Honor optional date-range filter (from="Y-m-d", to="Y-m-d")
        $from = $request->filled('from') ? $request->date('from') : null;
        $to = $request->filled('to') ? $request->date('to')->endOfDay() : null;

        $scopeFn = function ($query) use ($from, $to) {
            if ($from) {
                $query->where('created_at', '>=', $from);
            }
            if ($to) {
                $query->where('created_at', '<=', $to);
            }
            return $query;
        };

        $totalCostMonth = (float) Message::withoutGlobalScopes()->where('created_at', '>=', $monthStart)->sum('cost');
        $messagesMonth = Message::withoutGlobalScopes()->where('created_at', '>=', $monthStart)->count();
        $totalUsers = User::withoutGlobalScopes()->count();
        $totalTenants = Tenant::withoutGlobalScopes()->count();
        $campaignsMonth = Campaign::withoutGlobalScopes()->where('created_at', '>=', $monthStart)->count();

        $messagesInRange = Message::withoutGlobalScopes();
        $scopeFn($messagesInRange);
        $messagesInRange = $messagesInRange->count();

        $campaignsInRange = Campaign::withoutGlobalScopes();
        $scopeFn($campaignsInRange);
        $campaignsInRange = $campaignsInRange->count();

        $signupsInRange = Tenant::withoutGlobalScopes();
        $scopeFn($signupsInRange);
        $signupsInRange = $signupsInRange->count();

        return response()->json([
            'active_tenants' => Tenant::withoutGlobalScopes()->where('status', 'active')->count(),
            'trial_tenants' => Tenant::withoutGlobalScopes()->where('status', 'trial')->count(),
            'suspended_tenants' => Tenant::withoutGlobalScopes()->where('status', 'suspended')->count(),
            'total_tenants' => $totalTenants,
            'total_users' => $totalUsers,
            'new_signups_month' => Tenant::withoutGlobalScopes()->where('created_at', '>=', $monthStart)->count(),
            'signups_in_range' => $signupsInRange,
            'messages_today' => Message::withoutGlobalScopes()->whereDate('created_at', $today)->count(),
            'messages_month' => $messagesMonth,
            'messages_in_range' => $messagesInRange,
            'total_platform_cost_month' => $totalCostMonth,
            'campaigns_month' => $campaignsMonth,
            'campaigns_in_range' => $campaignsInRange,
            'mrr' => (float) Subscription::whereIn('status', ['active', 'trialing'])
                ->join('plans', 'plans.id', '=', 'subscriptions.plan_id')
                ->sum('plans.price_monthly'),
            'pending_invoices_amount' => (float) Invoice::where('status', 'pending')->sum('amount'),
            'open_conversations' => DB::table('conversations')->where('status', 'open')->count(),
        ]);
    }

    public function metrics(Request $request): JsonResponse
    {
        $from = $request->filled('from') ? $request->date('from') : now()->subDays(30);
        $to = $request->filled('to') ? $request->date('to')->endOfDay() : now();

        $daily = DB::table('messages')
            ->selectRaw('DATE(created_at) as date, 
                        SUM(CASE WHEN direction = "inbound" THEN 1 ELSE 0 END) as inbound,
                        SUM(CASE WHEN direction = "outbound" THEN 1 ELSE 0 END) as outbound,
                        COUNT(*) as total')
            ->whereBetween('created_at', [$from, $to])
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        return response()->json([
            'daily_messages' => $daily,
            'plan_distribution' => DB::table('plans')
                ->leftJoin('subscriptions', 'subscriptions.plan_id', '=', 'plans.id')
                ->whereIn('subscriptions.status', ['active', 'trialing'])
                ->selectRaw('plans.name, count(subscriptions.id) as tenants')
                ->groupBy('plans.name')
                ->get(),
        ]);
    }
}