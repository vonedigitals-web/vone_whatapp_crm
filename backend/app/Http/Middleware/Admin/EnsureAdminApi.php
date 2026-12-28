<?php

namespace App\Http\Middleware\Admin;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminApi
{
    public function handle(Request $request, Closure $next): Response
    {
        // Allowed when authenticated as a real Super Admin via the admin guard (session/web routes).
        if (Auth::guard('admin')->check()) {
            return $next($request);
        }

        // For Sanctum API tokens, the bearer must belong to an actual Admin,
        // NOT a regular tenant user. This is the hard rule that keeps normal
        // users out of the admin dashboard/API.
        $user = $request->user();
        if ($user instanceof \App\Models\Admin) {
            return $next($request);
        }

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Forbidden. Admin access only.'], 403);
        }

        return redirect()->route('admin.login');
    }
}
