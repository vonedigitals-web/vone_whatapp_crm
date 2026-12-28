<?php

namespace App\Http\Middleware\Admin;

use Closure;
use Illuminate\Cache\RateLimiter;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

class AdminRateLimiter
{
    public function __construct(protected RateLimiter $limiter)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $key = $this->resolveRequestSignature($request);

        $maxAttempts = $this->maxAttempts($request);
        $decaySeconds = 60;

        if ($this->limiter->tooManyAttempts($key, $maxAttempts)) {
            return $this->buildExceptionResponse($key, $maxAttempts, $decaySeconds);
        }

        $this->limiter->hit($key, $decaySeconds);

        $response = $next($request);

        return $this->addHeaders(
            $response,
            $maxAttempts,
            $this->limiter->remaining($key, $maxAttempts)
        );
    }

    protected function resolveRequestSignature(Request $request): string
    {
        $admin = auth('admin')->user();

        if ($admin) {
            return 'admin-api:' . $admin->id;
        }

        return 'admin-api:' . $this->hash($request->ip() . '|' . $request->userAgent());
    }

    protected function maxAttempts(Request $request): int
    {
        $method = strtoupper($request->method());

        if (in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return 60;
        }

        return 120;
    }

    protected function buildExceptionResponse(string $key, int $maxAttempts, int $decaySeconds): Response
    {
        $retryAfter = $this->limiter->availableIn($key);

        return response()->json([
            'message' => 'Too many requests. Please try again later.',
            'retry_after' => $retryAfter,
        ], 429)->withHeaders([
            'X-RateLimit-Limit' => $maxAttempts,
            'X-RateLimit-Remaining' => 0,
            'Retry-After' => $retryAfter,
        ]);
    }

    protected function addHeaders(Response $response, int $maxAttempts, int $remaining): Response
    {
        return $response->headers->set('X-RateLimit-Limit', $maxAttempts)
            ->set('X-RateLimit-Remaining', $remaining);
    }

    protected function hash(string $value): string
    {
        return sha1($value);
    }
}
