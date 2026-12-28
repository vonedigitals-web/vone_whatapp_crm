<?php

namespace Tests\Unit;

use Tests\TestCase;
use App\Services\Campaign\RateLimiter;

class RateLimiterTest extends TestCase
{
    public function test_rate_limiter_allows_sending(): void
    {
        $limiter = new RateLimiter();
        $allowed = $limiter->allow('test_phone_number_123', 80);

        $this->assertTrue($allowed);
    }

    public function test_rate_limiter_tier_limits(): void
    {
        $limiter = new RateLimiter();
        $limit = $limiter->limitForTier('TIER_1K');

        $this->assertIsInt($limit);
    }
}
