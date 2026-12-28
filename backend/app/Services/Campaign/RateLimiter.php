<?php

namespace App\Services\Campaign;

use Illuminate\Support\Facades\Cache;

/**
 * Per-WABA token-bucket rate limiter that respects Meta's quality-tier
 * sending caps. Also guards platform capacity per tenant.
 * Uses Laravel Cache with fail-safe fallback when Redis is not installed.
 */
class RateLimiter
{
    protected const CACHE_PREFIX = 'ratelimit:';

    /**
     * Check if the given phone number can send now.
     */
    public function allow(string $phoneNumberId, int $mpsLimit = 80): bool
    {
        $key = $this->key('waba:' . $phoneNumberId);

        try {
            $current = (int) Cache::get($key, 0);

            if ($current < $mpsLimit) {
                Cache::put($key, $current + 1, now()->addSeconds(1));
                return true;
            }

            return false;
        } catch (\Throwable $e) {
            // If cache driver encounters an issue, allow message to send (fail-open)
            return true;
        }
    }

    /**
     * Consume a token; returns false if over the limit.
     */
    public function consume(string $phoneNumberId, int $mpsLimit = 80): bool
    {
        return $this->allow($phoneNumberId, $mpsLimit);
    }

    /**
     * Throttle per tenant so one noisy customer can't starve others.
     */
    public function allowTenant(int $tenantId, int $perSecond = 20): bool
    {
        try {
            $key = $this->key('tenant:' . $tenantId);
            $current = (int) Cache::get($key, 0);

            if ($current < $perSecond) {
                Cache::put($key, $current + 1, now()->addSeconds(1));
                return true;
            }

            return false;
        } catch (\Throwable $e) {
            return true;
        }
    }

    /**
     * Get a Meta quality-tier mapped sending cap.
     */
    public function limitForTier(string $tier): int
    {
        $tiers = config('whatsapp.quality_tiers', []);
        return $tiers[$tier] ?? 80;
    }

    protected function key(string $suffix): string
    {
        return self::CACHE_PREFIX . $suffix;
    }
}