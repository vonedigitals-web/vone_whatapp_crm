<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class BridgeSanctumToWeb
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user() ?? auth('sanctum')->user();
        if ($user) {
            auth('web')->setUser($user);
            auth()->setUser($user);
        }
        return $next($request);
    }
}
