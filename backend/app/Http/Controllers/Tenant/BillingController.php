<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Subscription;
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class BillingController extends Controller
{
    public function index()
    {
        $tenantId = auth('web')->user()->tenant_id;

        $tenant = Tenant::with([
            'subscription.plan',
            'invoices' => fn($q) => $q->orderByDesc('created_at')->limit(10),
        ])->findOrFail($tenantId);

        return response()->json([
            'data' => [
                'tenant'       => $tenant->only('id', 'business_name', 'slug'),
                'subscription' => $tenant->subscription,
                'invoices'     => $tenant->invoices,
            ],
        ]);
    }

    public function subscribe(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $validated = $request->validate([
            'plan_id'   => 'required|exists:plans,id',
            'provider'  => 'required|string|in:razorpay,stripe',
            'interval'  => 'sometimes|string|in:monthly,annual',
        ]);

        $plan = \App\Models\Plan::findOrFail($validated['plan_id']);

        $tenant = Tenant::findOrFail($tenantId);

        try {
            if ($validated['provider'] === 'razorpay') {
                $key = config('services.razorpay.key_id') ?: config('services.razorpay.key');
                $secret = config('services.razorpay.key_secret') ?: config('services.razorpay.secret');
                $response = Http::withHeaders([
                    'Authorization' => 'Basic ' . base64_encode($key . ':' . $secret),
                ])->post('https://api.razorpay.com/v1/orders', [
                    'amount'   => (int) ($validated['interval'] === 'annual' ? $plan->annual_price * 100 : $plan->monthly_price * 100),
                    'currency' => 'INR',
                    'receipt'  => "tenant_{$tenantId}_plan_{$plan->id}_" . now()->timestamp,
                ]);

                return response()->json([
                    'data' => [
                        'provider' => 'razorpay',
                        'order_id' => $response->json('id'),
                        'amount'   => $response->json('amount'),
                        'currency' => $response->json('currency'),
                        'key'      => $key,
                    ],
                ]);
            }

            if ($validated['provider'] === 'stripe') {
                $response = Http::withHeaders([
                    'Authorization' => 'Bearer ' . config('services.stripe.secret'),
                ])->post('https://api.stripe.com/v1/checkout/sessions', [
                    'success_url' => config('app.frontend_url') . '/billing/success?session_id={CHECKOUT_SESSION_ID}',
                    'cancel_url'  => config('app.frontend_url') . '/billing/cancel',
                    'line_items[0][price_data][currency]'     => 'usd',
                    'line_items[0][price_data][unit_amount]'  => (int) ($validated['interval'] === 'annual' ? $plan->annual_price * 100 : $plan->monthly_price * 100),
                    'line_items[0][price_data][product_data][name]' => $plan->name . ' (' . ($validated['interval'] ?? 'monthly') . ')',
                    'line_items[0][quantity]'                 => 1,
                    'mode' => 'payment',
                    'metadata[tenant_id]' => $tenantId,
                    'metadata[plan_id]'   => $plan->id,
                ]);

                return response()->json([
                    'data' => [
                        'provider'     => 'stripe',
                        'session_id'   => $response->json('id'),
                        'session_url'  => $response->json('url'),
                    ],
                ]);
            }
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to create payment session.',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }

    public function checkout(Request $request, $slug)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $plan = \App\Models\Plan::where('slug', $slug)->where('is_active', true)->first();

        if (!$plan) {
            return response()->json([
                'message' => 'Invalid plan selected.',
            ], 404);
        }

        $tenant = Tenant::findOrFail($tenantId);
        $interval = $request->get('interval', 'monthly');
        $amount = ($interval === 'annual' ? $plan->price_yearly : $plan->price_monthly);

        try {
            // Prefer Razorpay (keys are configured).
            $key = config('services.razorpay.key_id') ?: config('services.razorpay.key');
            $secret = config('services.razorpay.key_secret') ?: config('services.razorpay.secret');

            $response = Http::withHeaders([
                'Authorization' => 'Basic ' . base64_encode($key . ':' . $secret),
                'Content-Type'  => 'application/json',
            ])->post('https://api.razorpay.com/v1/orders', [
                'amount'   => (int) round($amount * 100),
                'currency' => 'INR',
                'receipt'  => "tenant_{$tenantId}_plan_{$plan->id}_" . now()->timestamp,
                'notes'    => [
                    'tenant_id' => $tenantId,
                    'plan_id'   => $plan->id,
                    'plan_slug' => $plan->slug,
                    'interval'  => $interval,
                ],
            ]);

            if ($response->failed()) {
                return response()->json([
                    'message' => 'Payment provider could not create the order.',
                    'error'   => $response->json('error.description') ?: $response->json('error.reason'),
                ], 502);
            }

            return response()->json([
                'data' => [
                    'provider'          => 'razorpay',
                    'order_id'          => $response->json('id'),
                    'amount'            => $response->json('amount'),
                    'currency'          => $response->json('currency'),
                    'key'               => $key,
                    'plan'              => [
                        'name'  => $plan->name,
                        'slug'  => $plan->slug,
                        'price' => (float) $amount,
                    ],
                    'interval'          => $interval,
                    'checkout_url'      => null,
                ],
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'message' => 'Failed to create checkout session.',
                'error'   => $e->getMessage(),
            ], 500);
        }
    }


    public function verifyPayment(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;
        
        $validated = $request->validate([
            'razorpay_order_id'   => 'required|string',
            'razorpay_payment_id' => 'required|string',
            'razorpay_signature'  => 'required|string',
            'plan_slug'           => 'required|string',
            'interval'            => 'sometimes|string|in:monthly,annual',
        ]);

        $secret = config('services.razorpay.key_secret') ?: config('services.razorpay.secret');
        
        $generatedSignature = hash_hmac('sha256', $validated['razorpay_order_id'] . '|' . $validated['razorpay_payment_id'], $secret);

        if (hash_equals($generatedSignature, $validated['razorpay_signature'])) {
            $plan = \App\Models\Plan::where('slug', $validated['plan_slug'])->firstOrFail();
            $tenant = Tenant::findOrFail($tenantId);

            $interval = $validated['interval'] ?? 'monthly';

            $periodEnd = $interval === 'annual'
                ? now()->addYear()
                : now()->addMonth();

            $amount = $interval === 'annual'
                ? ($plan->price_yearly ?? $plan->price_monthly ?? 999)
                : ($plan->price_monthly ?? 999);

            // Update or create subscription with active status
            $subscription = Subscription::updateOrCreate(
                ['tenant_id' => $tenantId],
                [
                    'plan_id'                 => $plan->id,
                    'status'                  => 'active',
                    'current_period_end'      => $periodEnd,
                    'payment_provider'        => 'razorpay',
                    'payment_subscription_id' => $validated['razorpay_payment_id'],
                ]
            );

            // Log invoice
            $invoice = Invoice::create([
                'tenant_id'           => $tenantId,
                'subscription_id'     => $subscription->id,
                'amount'              => $amount,
                'currency'            => 'INR',
                'status'              => 'paid',
                'invoice_number'      => 'INV-' . strtoupper(uniqid()),
                'payment_id'          => $validated['razorpay_payment_id'],
                'razorpay_payment_id' => $validated['razorpay_payment_id'],
                'paid_at'             => now(),
            ]);

            // Update Tenant
            $tenant->update([
                'status' => 'active',
            ]);

            // Automatically send payment receipt PDF to tenant / user email
            try {
                $targetEmail = $tenant->email ?: (auth('web')->user()?->email);
                if ($targetEmail) {
                    \Illuminate\Support\Facades\Mail::to($targetEmail)->send(new \App\Mail\PaymentReceiptEmail($invoice));
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error('Failed to send receipt email on verifyPayment: ' . $e->getMessage());
            }

            return response()->json([
                'success'    => true,
                'message'    => 'Payment verified and plan activated successfully!',
                'plan'       => $plan,
                'invoice_id' => $invoice->id,
            ]);
        }

        return response()->json(['message' => 'Invalid payment signature'], 400);
    }

    public function activatePlan(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;
        $slug = $request->input('plan_slug') ?: $request->input('slug') ?: 'starter';

        $plan = \App\Models\Plan::where('slug', $slug)->first();
        if (!$plan) {
            return response()->json(['message' => 'No plan found.'], 404);
        }

        if (($plan->price_monthly ?? 0) > 0) {
            return response()->json([
                'message' => 'Payment required to activate ' . $plan->name . ' plan. Please complete checkout.',
                'checkout_required' => true,
            ], 402);
        }

        $tenant = Tenant::findOrFail($tenantId);

        $subscription = Subscription::updateOrCreate(
            ['tenant_id' => $tenantId],
            [
                'plan_id'            => $plan->id,
                'status'             => 'active',
                'current_period_end' => now()->addMonth(),
                'payment_provider'   => 'manual',
            ]
        );

        $tenant->update(['status' => 'active']);

        return response()->json([
            'success' => true,
            'message' => 'Free plan activated successfully!',
            'plan' => $plan,
        ]);
    }

    /**
     * Get real-time usage metrics for the active billing period.
     */
    public function usage(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;
        $tenant = Tenant::with('subscription.plan')->findOrFail($tenantId);
        $subscription = $tenant->subscription;

        $periodEnd = $subscription?->current_period_end ? \Carbon\Carbon::parse($subscription->current_period_end) : null;
        $isExpired = $subscription && $periodEnd && $periodEnd->isPast();
        $hasActiveSub = $subscription && $subscription->status === 'active' && !$isExpired;
        $plan = $hasActiveSub ? $subscription->plan : null;

        // Fetch Meta limits
        $metaLimitsData = \App\Http\Controllers\Api\Tenant\MetaSetupApiController::fetchAndSyncMetaLimits($tenantId, false);
        $metaLimit = $metaLimitsData['messaging_limit'] ?? 1000;
        $isUnlimitedMeta = ($metaLimit === -1 || $metaLimitsData['tier'] === 'TIER_UNLIMITED');

        $used24h = \App\Models\Message::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('direction', 'outbound')
            ->where('created_at', '>=', now()->subHours(24))
            ->distinct('conversation_id')
            ->count('conversation_id');

        $percent = ($metaLimit > 0 && !$isUnlimitedMeta) ? min(round(($used24h / $metaLimit) * 100), 100) : 0;

        return response()->json([
            'messages_used_this_period' => $used24h,
            'message_limit'             => $isUnlimitedMeta ? 'Unlimited' : $metaLimit,
            'is_unlimited'              => $isUnlimitedMeta,
            'percent'                   => $percent,
            'is_near_limit'             => $percent >= 90,
            'plan_name'                 => $plan?->name ?? 'No Active Plan',
            'current_period_end'        => $subscription?->current_period_end,
            'is_active'                 => $hasActiveSub,
            'is_expired'                => $isExpired,
            'meta_tier'                 => $metaLimitsData['tier'],
            'meta_tier_label'           => $metaLimitsData['tier_label'],
            'meta_messaging_limits'     => $metaLimitsData,
        ]);
    }

    /**
     * Get billing invoices history.
     */
    public function invoices(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $invoices = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->orderByDesc('id')
            ->get()
            ->map(function ($inv) {
                return [
                    'id'             => $inv->id,
                    'invoice_number' => $inv->invoice_number ?: "INV-{$inv->id}",
                    'amount'         => (float) $inv->amount,
                    'currency'       => $inv->currency ?: 'INR',
                    'status'         => $inv->status,
                    'payment_id'     => $inv->payment_id ?: $inv->razorpay_payment_id,
                    'paid_at'        => $inv->paid_at ?: $inv->created_at,
                    'download_url'   => "/api/billing/invoices/{$inv->id}/download",
                ];
            });

        return response()->json(['data' => $invoices]);
    }

    /**
     * Download tenant invoice receipt PDF.
     */
    public function download(Request $request, $id)
    {
        $user = auth('web')->user() ?? auth('sanctum')->user();
        $tenantId = $user?->tenant_id;

        $invoice = Invoice::withoutGlobalScopes()
            ->when($tenantId, fn($q) => $q->where('tenant_id', $tenantId))
            ->findOrFail($id);

        $pdfService = new \App\Services\Billing\ReceiptPdfService();
        $pdf = $pdfService->generate($invoice);

        $filename = 'Receipt-' . ($invoice->invoice_number ?: $invoice->id) . '.pdf';

        return response($pdf, 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'inline; filename="' . $filename . '"',
        ]);
    }

    public function cancel(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $subscription = Subscription::where('tenant_id', $tenantId)->latest()->first();
        if ($subscription) {
            $subscription->update(['status' => 'cancelled']);
        }

        Tenant::where('id', $tenantId)->update(['status' => 'inactive']);

        return response()->json([
            'success' => true,
            'message' => 'Subscription cancelled successfully.',
        ]);
    }
}
