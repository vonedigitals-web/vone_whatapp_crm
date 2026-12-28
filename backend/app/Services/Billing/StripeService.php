<?php

namespace App\Services\Billing;

use App\Models\Subscription;
use App\Models\Invoice;
use App\Models\Plan;
use App\Models\Tenant;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class StripeService
{
    protected string $secretKey;
    protected string $baseUrl = 'https://api.stripe.com/v1';

    public function __construct()
    {
        $this->secretKey = config('services.stripe.secret') ?? env('STRIPE_SECRET');
    }

    /**
     * Create a Checkout session for a subscription.
     */
    public function createCheckoutSession(Tenant $tenant, Plan $plan, string $period = 'monthly'): array
    {
        $amount = ($period === 'monthly' ? $plan->price_monthly : $plan->price_yearly) * 100;

        $response = Http::withToken($this->secretKey)
            ->asForm()
            ->post("{$this->baseUrl}/checkout/sessions", [
                'mode' => 'subscription',
                'line_items[0][price_data][currency]' => 'inr',
                'line_items[0][price_data][product_data][name]' => $plan->name,
                'line_items[0][price_data][unit_amount]' => (int) $amount,
                'line_items[0][price_data][recurring][interval]' => 'month',
                'line_items[0][quantity]' => 1,
                'success_url' => 'https://yourdomain.com/billing?status=success',
                'cancel_url' => 'https://yourdomain.com/billing?status=cancelled',
                'metadata[tenant_id]' => $tenant->id,
                'metadata[plan_id]' => $plan->id,
                'customer_email' => $tenant->email,
            ]);

        if ($response->failed()) {
            throw new \RuntimeException('Stripe session error: ' . $response->body());
        }

        return $response->json();
    }

    /**
     * Verify a Stripe webhook signature.
     */
    public function verifyWebhook(string $payload, ?string $signature, ?string $secret): bool
    {
        if (empty($signature) || empty($secret)) {
            return false;
        }
        try {
            return (bool) \Stripe\Webhook::constructEvent($payload, $signature, $secret);
        } catch (\Throwable $e) {
            Log::warning('Stripe webhook verification failed', ['error' => $e->getMessage()]);
            return false;
        }
    }

    /**
     * Handle a Stripe webhook event.
     */
    public function handleWebhook(string $event, array $payload): void
    {
        $object = $payload['data']['object'] ?? [];

        match ($event) {
            'checkout.session.completed' => $this->handleCheckoutCompleted($object),
            'customer.subscription.updated' => $this->handleSubscriptionUpdated($object),
            'customer.subscription.deleted' => $this->handleSubscriptionDeleted($object),
            'invoice.paid' => $this->handleInvoicePaid($object),
            'invoice.payment_failed' => $this->handleInvoicePaymentFailed($object),
            default => Log::info('Unhandled Stripe event', ['event' => $event]),
        };
    }

    protected function handleCheckoutCompleted(array $object): void
    {
        $tenantId = $object['metadata']['tenant_id'] ?? null;
        $planId = $object['metadata']['plan_id'] ?? null;
        if (!$tenantId || !$planId) {
            return;
        }

        Subscription::where('tenant_id', $tenantId)->update([
            'status' => 'active',
            'payment_subscription_id' => $object['subscription'] ?? null,
            'payment_customer_id' => $object['customer'] ?? null,
            'current_period_start' => now(),
            'current_period_end' => now()->addMonth(),
        ]);
    }

    protected function handleSubscriptionUpdated(array $object): void
    {
        Subscription::where('payment_subscription_id', $object['id'])
            ->update([
                'status' => $object['cancel_at_period_end'] ? 'cancelled' : 'active',
                'current_period_end' => isset($object['current_period_end'])
                    ? date('Y-m-d H:i:s', $object['current_period_end'])
                    : null,
            ]);
    }

    protected function handleSubscriptionDeleted(array $object): void
    {
        Subscription::where('payment_subscription_id', $object['id'])
            ->update(['status' => 'cancelled', 'cancelled_at' => now()]);
    }

    protected function handleInvoicePaid(array $object): void
    {
        $subId = $object['subscription'] ?? null;
        $subscription = Subscription::where('payment_subscription_id', $subId)->first();
        if (!$subscription) {
            return;
        }

        Invoice::create([
            'tenant_id' => $subscription->tenant_id,
            'subscription_id' => $subscription->id,
            'amount' => ($object['amount_paid'] ?? 0) / 100,
            'currency' => strtoupper($object['currency'] ?? 'inr'),
            'status' => 'paid',
            'payment_id' => $object['payment_intent'] ?? $object['id'] ?? null,
            'invoice_url' => $object['hosted_invoice_url'] ?? null,
            'paid_at' => now(),
            'invoice_number' => 'INV-' . date('Ymd') . '-' . strtoupper(uniqid()),
        ]);
    }

    protected function handleInvoicePaymentFailed(array $object): void
    {
        $subId = $object['subscription'] ?? null;
        Subscription::where('payment_subscription_id', $subId)->update(['status' => 'past_due']);
        Log::warning('Stripe invoice payment failed', ['invoice' => $object['id']]);
    }
}