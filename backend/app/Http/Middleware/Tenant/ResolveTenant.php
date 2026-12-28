<?php

namespace App\Http\Middleware\Tenant;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\View;
use Symfony\Component\HttpFoundation\Response;

class ResolveTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = null;

        if ($user = Auth::guard('web')->user()) {
            $tenant = $user->tenant;
        } elseif ($admin = Auth::guard('admin')->user()) {
            $tenant = $request->route('tenant') !== null
                ? \App\Models\Tenant::withoutGlobalScopes()->find($request->route('tenant'))
                : null;
        }

        $request->attributes->set('tenant', $tenant);

        if ($tenant) {
            View::share('currentTenant', $tenant);
        }

        return $next($request);
    }
}
