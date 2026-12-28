<?php

namespace App\Scopes;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use Illuminate\Support\Facades\Auth;

class TenantScope implements Scope
{
    private static bool $isResolving = false;
    private static ?int $cachedTenantId = null;
    private static bool $hasCached = false;

    public function apply(Builder $builder, Model $model)
    {
        // Prevent circular recursion if Auth::user() triggers User query
        if (self::$isResolving) {
            return;
        }

        // Do not scope User queries when authenticating
        if ($model instanceof \App\Models\User && self::$isResolving) {
            return;
        }

        $tenantId = $this->resolveTenantId();

        if ($tenantId === null) {
            return;
        }

        $builder->where($model->getTable() . '.tenant_id', $tenantId);
    }

    protected function resolveTenantId(): ?int
    {
        if (self::$hasCached) {
            return self::$cachedTenantId;
        }

        if (self::$isResolving) {
            return null;
        }

        self::$isResolving = true;

        try {
            $request = request();

            if ($request && ($resolvedTenant = $request->attributes->get('tenant'))) {
                if (isset($resolvedTenant->id) && $resolvedTenant->id !== null) {
                    self::$cachedTenantId = (int) $resolvedTenant->id;
                    self::$hasCached = true;
                    return self::$cachedTenantId;
                }
            }

            // Direct check without re-triggering auth callbacks if already present
            if ($request && ($user = $request->user())) {
                if (isset($user->tenant_id) && $user->tenant_id !== null) {
                    self::$cachedTenantId = (int) $user->tenant_id;
                    self::$hasCached = true;
                    return self::$cachedTenantId;
                }
            }

            if (Auth::guard('web')->check()) {
                $user = Auth::guard('web')->user();
                if ($user && isset($user->tenant_id) && $user->tenant_id !== null) {
                    self::$cachedTenantId = (int) $user->tenant_id;
                    self::$hasCached = true;
                    return self::$cachedTenantId;
                }
            }

            if (Auth::guard('sanctum')->check()) {
                $user = Auth::guard('sanctum')->user();
                if ($user && isset($user->tenant_id) && $user->tenant_id !== null) {
                    self::$cachedTenantId = (int) $user->tenant_id;
                    self::$hasCached = true;
                    return self::$cachedTenantId;
                }
            }

            return null;
        } finally {
            self::$isResolving = false;
        }
    }

    public static function resetCache(): void
    {
        self::$cachedTenantId = null;
        self::$hasCached = false;
        self::$isResolving = false;
    }
}
