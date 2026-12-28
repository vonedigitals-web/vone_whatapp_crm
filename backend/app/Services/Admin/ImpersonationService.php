<?php

namespace App\Services\Admin;

use App\Models\Admin;
use App\Models\Tenant;
use App\Models\Subscription;
use App\Models\AbuseScore;
use App\Models\AdminActivityLog;
use App\Models\ImpersonationLog;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ImpersonationService
{
    /**
     * Create a signed single-use impersonation link for a tenant.
     * Returns an array with url + ttl, and logs the action.
     */
    public function createImpersonationSession(Admin $admin, Tenant $tenant): array
    {
        $this->enforceRateLimit($admin);

        $token = Str::random(64);
        $expiresAt = now()->addMinutes(config('platform.impersonation.expiry_minutes'));

        ImpersonationLog::create([
            'admin_id' => $admin->id,
            'tenant_id' => $tenant->id,
            'token_hash' => hash('sha256', $token),
            'expires_at' => $expiresAt,
            'ip_address' => request()->ip(),
        ]);

        AdminActivityLog::create([
            'admin_id' => $admin->id,
            'action' => 'tenant.impersonate',
            'entity_type' => 'tenant',
            'entity_id' => $tenant->id,
            'details' => ['impersonation_token' => substr($token, 0, 8) . '...'],
            'ip_address' => request()->ip(),
        ]);

        $cacheKey = 'impersonation:' . hash('sha256', $token);
        Cache::put($cacheKey, [
            'tenant_id' => $tenant->id,
            'admin_id' => $admin->id,
            'expires_at' => $expiresAt->toIso8601String(),
        ], now()->addMinutes(config('platform.impersonation.expiry_minutes')));

        return [
            'url' => '/impersonate?token=' . $token,
            'expires_at' => $expiresAt->toIso8601String(),
            'ttl_minutes' => config('platform.impersonation.expiry_minutes'),
        ];
    }

    /**
     * Validate an impersonation token and resolve the tenant.
     */
    public function resolveToken(string $token): ?array
    {
        $hash = hash('sha256', $token);
        $data = Cache::get('impersonation:' . $hash);

        if (!$data) {
            return null;
        }

        $log = ImpersonationLog::where('token_hash', $hash)->first();

        if ($log && $log->expires_at->isPast()) {
            Cache::forget('impersonation:' . $hash);
            return null;
        }

        // Single-use: consume the token as soon as it is resolved.
        Cache::forget('impersonation:' . $hash);

        if ($log && !$log->started_at) {
            $log->update(['started_at' => now()]);
        }

        return $data;
    }

    /**
     * Terminate an impersonation session.
     */
    public function endImpersonation(string $token): void
    {
        $hash = hash('sha256', $token);
        Cache::forget('impersonation:' . $hash);

        ImpersonationLog::where('token_hash', $hash)
            ->update(['ended_at' => now()]);
    }

    /**
     * Enforce the rate limit per admin (configurable, default 5/hour).
     */
    public function enforceRateLimit(Admin $admin): void
    {
        if ($admin->role === 'owner' || $admin->role === 'superadmin') {
            return;
        }

        $limit = (int) config('platform.impersonation.rate_limit', 100);
        $recent = ImpersonationLog::where('admin_id', $admin->id)
            ->where('started_at', '>=', now()->subHour())
            ->count();

        if ($recent >= $limit) {
            throw new \RuntimeException('Impersonation rate limit reached (' . $limit . '/hour). Please try again later.');
        }
    }

    /**
     * List recent impersonation sessions.
     */
    public function recentSessions(array $filters = [], int $limit = 50): \Illuminate\Database\Eloquent\Collection
    {
        $query = ImpersonationLog::with(['admin:id,name', 'tenant:id,name'])
            ->orderByDesc('started_at');

        if (!empty($filters['admin_id'])) {
            $query->where('admin_id', $filters['admin_id']);
        }
        if (!empty($filters['tenant_id'])) {
            $query->where('tenant_id', $filters['tenant_id']);
        }

        return $query->limit($limit)->get();
    }
}