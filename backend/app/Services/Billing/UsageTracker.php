<?php

namespace App\Services\Billing;

use App\Models\Subscription;
use App\Models\Alert;

class UsageTracker
{
    /**
     * Record a message send against the tenant's quota.
     */
    public function recordMessage(int $tenantId): void
    {
        $subscription = $this->activeSubscription($tenantId);
        if (!$subscription) {
            return;
        }

        $subscription->increment('messages_used');

        if ($this->quotaUsage($subscription) >= 80 && $this->quotaUsage($subscription) < 100) {
            Alert::firstOrCreate(
                ['tenant_id' => $tenantId, 'category' => 'billing', 'title' => 'Quota nearing limit'],
                ['severity' => 'warning', 'message' => 'Tenant has used ' . $this->quotaUsage($subscription) . '% of their message quota.']
            );
        }

        if ($this->exceedsQuota($subscription)) {
            Alert::firstOrCreate(
                ['tenant_id' => $tenantId, 'category' => 'billing', 'title' => 'Message quota exceeded'],
                ['severity' => 'critical', 'message' => 'Tenant has exceeded their message quota and sends will be blocked.']
            );
        }
    }

    /**
     * Record a new contact.
     */
    public function recordContact(int $tenantId): void
    {
        $subscription = $this->activeSubscription($tenantId);
        if ($subscription) {
            $subscription->increment('contacts_used');
        }
    }

    /**
     * Check a subscription's message quota usage.
     */
    public function quotaUsage(Subscription $subscription): float
    {
        $plan = $subscription->plan;
        if (!$plan || $plan->message_quota <= 0) {
            return 0;
        }
        return round(($subscription->messages_used / $plan->message_quota) * 100, 2);
    }

    /**
     * Whether the tenant has exceeded (or is near) their plan quota.
     */
    public function exceedsQuota(Subscription $subscription): bool
    {
        $plan = $subscription->plan;
        if (!$plan) {
            return false;
        }
        return $subscription->messages_used >= $plan->message_quota;
    }

    /**
     * Get remaining messages before hard cap.
     */
    public function remainingMessages(Subscription $subscription): int
    {
        $plan = $subscription->plan;
        return $plan ? max(0, $plan->message_quota - $subscription->messages_used) : 0;
    }

    protected function activeSubscription(int $tenantId): ?Subscription
    {
        return Subscription::with('plan')
            ->where('tenant_id', $tenantId)
            ->whereIn('status', ['active', 'trialing'])
            ->latest()
            ->first();
    }
}