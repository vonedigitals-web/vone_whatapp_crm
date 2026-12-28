<?php

namespace App\Services\Billing;

use App\Models\Subscription;
use App\Models\Plan;
use App\Models\Invoice;
use App\Models\Tenant;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class RazorpayService
{
    protected string $keyId;
    protected string $keySecret;
    protected string $baseUrl = 'https://api.razorpay.com/v1';

    public function __construct()
    {
        $this->keyId = config('services.razorpay.key_id') ?? env('RAZORPAY_KEY_ID');
        $this->keySecret = config('services.razorpay.key_secret') ?? env('RAZORPAY_KEY_SECRET');
    }

    /**
     * Create a subscription for a tenant.
     */
    public function createSubscription(Tenant $tenant, Plan $plan, string $period = 'monthly'): array
    {
        $amount = $period === 'monthly' ? $plan->price_monthly : $plan->price_yearly;

        $response = Http::withBasicAuth($this->keyId, $this->keySecret)
            ->post("{$this->baseUrl}/subscriptions", [
                'plan_id' => $this->ensurePlan($plan, $amount),
                'customer_notify' => 1,
                'total_count' => 12,
                'notes' => [
                    'tenant_id' => $tenant->id,
                    'tenant_name' => $tenant->name,
                    'plan' => $plan->slug,
                ],
            ]);

        if ($response->failed()) {
            throw new \RuntimeException('Razorpay subscription error: ' . $response->body());
        }

        Log::info('Razorpay subscription created', ['tenant_id' => $tenant->id]);
        return $response->json();
    }

    /**
     * Look up / create a Razorpay plan for the given price.
     */
    protected function ensurePlan(Plan $plan, float $amount): string
    {
        $response = Http::withBasicAuth($this->keyId, $this->keySecret)
            ->get("{$this->baseUrl}/plans");

        $data = $response->json('items', []);
        foreach ($data as $item) {
            if ($item['item']['name'] === $plan->slug && (int) $item['item']['amount'] === (int) ($amount * 100)) {
                return $item['id'];
            }
        }

        $create = Http::withBasicAuth($this->keyId, $this->keySecret)
            ->post("{$this->baseUrl}/plans", [
                'period' => 'monthly',
                'interval' => 1,
                'item' => [
                    'name' => $plan->slug,
                    'amount' => (int) ($amount * 100),
                    'currency' => 'INR',
                    'description' => $plan->name,
                ],
            ]);

        return $create->json('id');
    }

    /**
     * Cancel a subscription.
     */
    public function cancelSubscription(string $razorpaySubscriptionId): void
    {
        Http::withBasicAuth($this->keyId, $this->keySecret)
            ->post("{$this->baseUrl}/subscriptions/{$razorpaySubscriptionId}/cancel");
    }

    /**
     * Fetch an invoice by payment id.
     */
    public function fetchPayment(string $paymentId): array
    {
        $response = Http::withBasicAuth($this->keyId, $this->keySecret)
            ->get("{$this->baseUrl}/payments/{$paymentId}");

        return $response->json();
    }

    /**
     * Verify a Razorpay webhook signature.
     */
    public function verifyWebhook(string $payload, ?string $signature): bool
    {
        if (empty($signature)) {
            return false;
        }
        $secret = config('services.razorpay.webhook_secret') ?? env('RAZORPAY_WEBHOOK_SECRET');
        if (empty($secret)) {
            return false;
        }
        $expected = hash_hmac('sha256', $payload, $secret);
        return hash_equals($expected, $signature);
    }

    /**
     * Handle a subscription/order webhook event.
     */
    public function handleWebhook(string $event, array $payload): void
    {
        match ($event) {
            'subscription.charged' => $this->handleCharged($payload),
            'payment.failed' => $this->handlePaymentFailed($payload),
            'subscription.cancelled' => $this->handleCancelled($payload),
            default => Log::info('Unhandled Razorpay event', ['event' => $event]),
        };
    }

    protected function handleCharged(array $payload): void
    {
        $subId = $payload['subscription']['id'] ?? null;
        $subscription = Subscription::where('payment_subscription_id', $subId)->first();
        if (!$subscription) {
            return;
        }

        $subscription->update([
            'status' => 'active',
            'current_period_start' => now(),
            'current_period_end' => now()->addMonth(),
        ]);

        // Unlock Tenant
        $tenant = $subscription->tenant;
        if ($tenant) {
            $tenant->update(['status' => 'active']);
        }

        $invoice = Invoice::create([
            'tenant_id' => $subscription->tenant_id,
            'subscription_id' => $subscription->id,
            'amount' => ($payload['amount'] ?? 0) / 100,
            'currency' => 'INR',
            'status' => 'paid',
            'payment_id' => $payload['payment_id'] ?? null,
            'paid_at' => now(),
            'invoice_number' => 'INV-' . date('Ymd') . '-' . strtoupper(uniqid()),
        ]);

        // Automatically send payment receipt PDF to tenant email
        try {
            $targetEmail = $tenant?->email ?: $tenant?->users()?->first()?->email;
            if ($targetEmail) {
                \Illuminate\Support\Facades\Mail::to($targetEmail)->send(new \App\Mail\PaymentReceiptEmail($invoice));
            }
        } catch (\Throwable $e) {
            Log::error('Failed to send receipt email on webhook: ' . $e->getMessage());
        }
    }

    protected function handlePaymentFailed(array $payload): void
    {
        $subId = $payload['subscription']['id'] ?? null;
        $subscription = Subscription::where('payment_subscription_id', $subId)->first();
        if ($subscription) {
            $subscription->update(['status' => 'past_due']);
        }
        Log::warning('Razorpay payment failed', ['payload' => $payload]);
    }

    protected function handleCancelled(array $payload): void
    {
        $subId = $payload['subscription']['id'] ?? null;
        Subscription::where('payment_subscription_id', $subId)
            ->update(['status' => 'cancelled', 'cancelled_at' => now()]);
    }
}