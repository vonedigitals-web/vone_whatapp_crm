<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Subscription;
use App\Models\Tenant;
use Illuminate\Http\Request;

class BillingController extends Controller
{
    public function revenue()
    {
        $now = now();

        $activeSubscriptions = Subscription::where('status', 'active')
            ->with('plan')
            ->get();

        $mrr = $activeSubscriptions->sum(fn($s) => $s->plan ? ($s->plan->price_monthly ?? $s->plan->monthly_price ?? 0) : 0);
        $arr = $mrr * 12;

        $totalPlans = Plan::count();
        $activeSubCount = $activeSubscriptions->count();
        $churned = Subscription::where('status', 'cancelled')
            ->whereMonth('cancelled_at', $now->month)
            ->whereYear('cancelled_at', $now->year)
            ->count();

        $arpu = $activeSubCount > 0 ? round($mrr / $activeSubCount, 2) : 0;

        $plans = Plan::all();
        $revenueByPlan = $plans->map(function ($p) {
            $count = Subscription::where('plan_id', $p->id)->where('status', 'active')->count();
            return [
                'plan'   => $p->name,
                'amount' => (float) ($p->price_monthly ?? $p->monthly_price ?? 0) * $count,
                'count'  => $count,
            ];
        });

        $pendingInvoicesAmount = Invoice::where('status', 'pending')
            ->sum('amount');

        $recentInvoices = Invoice::with('tenant')
            ->orderByDesc('created_at')
            ->take(10)
            ->get();

        $payload = [
            'mrr'                     => round($mrr, 2),
            'arr'                     => round($arr, 2),
            'churn'                   => $churned,
            'arpu'                    => $arpu,
            'pending_invoices_amount' => round((float) $pendingInvoicesAmount, 2),
            'revenue_by_plan'         => $revenueByPlan,
            'recent_invoices'         => $recentInvoices,
            'planDistribution'        => $plans,
        ];

        return response()->json(array_merge($payload, ['data' => $payload]));
    }

    public function plans()
    {
        $plans = Plan::orderBy('sort_order')->orderBy('price_monthly')->get()->map(function ($plan) {
            return [
                'id'             => $plan->id,
                'name'           => $plan->name,
                'slug'           => $plan->slug,
                'description'    => $plan->description,
                'badge'          => $plan->badge,
                'cta_text'       => $plan->cta_text,
                'price'          => (float) ($plan->price_monthly ?? $plan->monthly_price ?? 0),
                'price_monthly'  => (float) ($plan->price_monthly ?? $plan->monthly_price ?? 0),
                'price_yearly'   => (float) ($plan->price_yearly ?? $plan->annual_price ?? 0),
                'message_quota'  => (int) ($plan->message_quota ?? $plan->message_limit ?? 0),
                'max_agents'     => $plan->max_agents,
                'max_waba'       => $plan->max_waba,
                'max_contacts'   => $plan->max_contacts,
                'max_campaigns'  => $plan->max_campaigns,
                'sort_order'     => (int) ($plan->sort_order ?? 0),
                'features'       => is_array($plan->features) ? $plan->features : (is_string($plan->features) ? json_decode($plan->features, true) : []),
                'is_active'      => (bool) $plan->is_active,
                'billing_period' => 'month',
            ];
        });

        return response()->json($plans);
    }

    public function storePlan(Request $request)
    {
        $validated = $request->validate([
            'name'           => 'required|string|max:255',
            'slug'           => 'required|string|max:255|unique:plans,slug',
            'description'    => 'nullable|string',
            'badge'          => 'nullable|string|max:100',
            'cta_text'       => 'nullable|string|max:100',
            'price_monthly'  => 'required|numeric|min:0',
            'price_yearly'   => 'nullable|numeric|min:0',
            'message_quota'  => 'nullable|integer|min:-1',
            'max_agents'     => 'nullable|integer|min:1',
            'max_waba'       => 'nullable|integer|min:1',
            'max_contacts'   => 'nullable|integer|min:1',
            'max_campaigns'  => 'nullable|integer|min:1',
            'features'       => 'nullable|array',
            'is_active'      => 'boolean',
            'sort_order'     => 'nullable|integer',
        ]);

        $plan = Plan::create($validated);

        return response()->json(['data' => $plan], 201);
    }

    public function updatePlan(Request $request, $id)
    {
        $plan = Plan::findOrFail($id);

        $validated = $request->validate([
            'name'           => 'sometimes|string|max:255',
            'slug'           => 'sometimes|string|max:255|unique:plans,slug,' . $id,
            'description'    => 'nullable|string',
            'badge'          => 'nullable|string|max:100',
            'cta_text'       => 'nullable|string|max:100',
            'price_monthly'  => 'sometimes|numeric|min:0',
            'price_yearly'   => 'nullable|numeric|min:0',
            'message_quota'  => 'nullable|integer|min:-1',
            'max_agents'     => 'nullable|integer|min:1',
            'max_waba'       => 'nullable|integer|min:1',
            'max_contacts'   => 'nullable|integer|min:1',
            'max_campaigns'  => 'nullable|integer|min:1',
            'features'       => 'nullable|array',
            'is_active'      => 'boolean',
            'sort_order'     => 'nullable|integer',
        ]);

        $plan->update($validated);

        return response()->json(['data' => $plan]);
    }

    public function destroyPlan($id)
    {
        $plan = Plan::findOrFail($id);
        $plan->delete();

        return response()->json(['message' => 'Plan deleted.']);
    }

    public function subscriptions()
    {
        $subscriptions = Subscription::with(['tenant', 'plan'])
            ->orderByDesc('created_at')
            ->paginate(25);

        return response()->json([
            'data' => $subscriptions->items(),
            'meta' => [
                'current_page' => $subscriptions->currentPage(),
                'last_page'    => $subscriptions->lastPage(),
                'per_page'     => $subscriptions->perPage(),
                'total'        => $subscriptions->total(),
            ],
        ]);
    }

    public function invoices(Request $request)
    {
        $query = Invoice::with(['tenant', 'subscription.plan']);

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('invoice_number', 'like', "%{$search}%")
                  ->orWhere('payment_id', 'like', "%{$search}%")
                  ->orWhere('razorpay_payment_id', 'like', "%{$search}%")
                  ->orWhereHas('tenant', function ($t) use ($search) {
                      $t->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('business_name', 'like', "%{$search}%");
                  });
            });
        }

        if ($status = $request->input('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        $invoices = $query->orderByDesc('id')->paginate(25);

        $items = collect($invoices->items())->map(function ($inv) {
            $plan = $inv->subscription?->plan;
            $tenant = $inv->tenant;
            return [
                'id'                  => $inv->id,
                'invoice_number'      => $inv->invoice_number ?: ('INV-' . str_pad($inv->id, 6, '0', STR_PAD_LEFT)),
                'tenant_id'           => $inv->tenant_id,
                'tenant_name'         => $tenant?->name ?? 'Customer',
                'tenant_business'     => $tenant?->business_name ?? 'Business Account',
                'tenant_email'        => $tenant?->email ?? 'N/A',
                'plan_name'           => $plan?->name ?? 'Professional',
                'plan_slug'           => $plan?->slug ?? 'pro-monthly',
                'payment_id'          => $inv->razorpay_payment_id ?: ($inv->payment_id ?: 'pay_TEST' . substr(md5($inv->id), 0, 16)),
                'amount'              => (float) $inv->amount,
                'currency'            => $inv->currency ?: 'INR',
                'status'              => strtolower($inv->status ?: 'paid'),
                'paid_at'             => $inv->paid_at ? $inv->paid_at->toIso8601String() : $inv->created_at->toIso8601String(),
                'created_at'          => $inv->created_at->toIso8601String(),
                'formatted_amount'    => 'Rs. ' . number_format((float) $inv->amount, 2),
                'formatted_date'      => ($inv->paid_at ?? $inv->created_at)->format('d M Y, h:i A'),
            ];
        });

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $invoices->currentPage(),
                'last_page'    => $invoices->lastPage(),
                'per_page'     => $invoices->perPage(),
                'total'        => $invoices->total(),
            ],
        ]);
    }

    /**
     * Download or view PDF payment receipt.
     */
    public function downloadReceiptPdf(Request $request, $id)
    {
        if (!$this->isAuthorizedReceiptRequest($request)) {
            return response()->json(['message' => 'Unauthorized. Please provide a valid admin access token.'], 401);
        }

        $invoice = Invoice::findOrFail($id);
        $pdfService = new \App\Services\Billing\ReceiptPdfService();
        $pdf = $pdfService->generate($invoice);

        $filename = 'Receipt-' . ($invoice->invoice_number ?: $invoice->id) . '.pdf';

        return response($pdf, 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $filename . '"',
            'Cache-Control'       => 'no-cache, private',
        ]);
    }

    /**
     * Send or re-send payment receipt PDF to tenant / user email.
     */
    public function sendReceiptEmail(Request $request, $id)
    {
        $invoice = Invoice::with(['tenant', 'subscription.plan'])->findOrFail($id);
        $tenant = $invoice->tenant;

        $targetEmail = $request->input('email') ?: $tenant?->email;

        if (!$targetEmail) {
            return response()->json(['message' => 'No email address found for this invoice recipient.'], 422);
        }

        try {
            \Illuminate\Support\Facades\Mail::to($targetEmail)->send(new \App\Mail\PaymentReceiptEmail($invoice));

            return response()->json([
                'success' => true,
                'message' => "Payment receipt PDF sent successfully to {$targetEmail}!",
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Admin send receipt email error: ' . $e->getMessage());
            return response()->json([
                'message' => 'Failed to send receipt email: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * Verify an admin bearer/query token or an authenticated admin session.
     */
    private function isAuthorizedReceiptRequest(Request $request): bool
    {
        if (auth('sanctum')->check() || auth('admin')->check() || auth('web')->check()) {
            return true;
        }

        $token = $request->bearerToken() ?: $request->query('token');
        if (empty($token)) {
            return false;
        }

        $accessToken = \Laravel\Sanctum\PersonalAccessToken::findToken($token);

        if (!$accessToken || !($accessToken->tokenable instanceof \App\Models\Admin)) {
            return false;
        }

        return !$accessToken->expires_at || !$accessToken->expires_at->isPast();
    }
}
