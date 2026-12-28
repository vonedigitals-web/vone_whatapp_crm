<?php

namespace App\Services\TenantMedia;

use App\Models\Tenant;
use Illuminate\Support\Str;

/**
 * Resolves a per-tenant media directory so every tenant (user) keeps its own
 * files on the server under a human-friendly folder, e.g.:
 *
 *   media/mahi/templates
 *   media/v-one-digitals/templates
 *
 * Falls back to the tenant id when no slug is available.
 */
class TenantMediaService
{
    /**
     * Build a storage-relative directory path for a tenant + module.
     * The returned value is passed directly to File::store($directory, 'public').
     */
    public static function directory(int $tenantId, string $module = 'media'): string
    {
        $slug = null;

        try {
            $tenant = Tenant::withoutGlobalScopes()->where('id', $tenantId)->first();
            $slug   = $tenant?->slug ?? null;
        } catch (\Throwable $e) {
            $slug = null;
        }

        $safeSlug = $slug ? Str::slug($slug) : null;

        if ($safeSlug === null || $safeSlug === '') {
            $safeSlug = 'tenant-' . $tenantId;
        }

        return 'media/' . $safeSlug . '/' . $module;
    }
}