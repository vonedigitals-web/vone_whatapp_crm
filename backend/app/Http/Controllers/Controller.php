<?php

namespace App\Http\Controllers;

use Illuminate\Foundation\Auth\Access\AuthorizesRequests;
use Illuminate\Foundation\Validation\ValidatesRequests;
use Illuminate\Routing\Controller as BaseController;

class Controller extends BaseController
{
    use AuthorizesRequests, ValidatesRequests;

    public function tenantUser(?\Illuminate\Http\Request $request = null)
    {
        $req = $request ?? request();
        return $req?->user()
            ?? auth('sanctum')->user()
            ?? auth('web')->user()
            ?? auth()->user();
    }

    public function tenantId(?\Illuminate\Http\Request $request = null): int
    {
        $user = $this->tenantUser($request);
        if ($user && isset($user->tenant_id) && $user->tenant_id !== null) {
            return (int) $user->tenant_id;
        }

        return (int) (\App\Models\Tenant::first()?->id ?? 1);
    }
}