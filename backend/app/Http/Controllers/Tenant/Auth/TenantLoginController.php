<?php

namespace App\Http\Controllers\Tenant\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class TenantLoginController extends Controller
{
    public function show(Request $request)
    {
        if ($request->wantsJson()) {
            return response()->json(['message' => 'Tenant login page']);
        }

        foreach ([
            public_path('tenant.html'),
            base_path('tenant.html'),
            base_path('public/tenant.html'),
        ] as $candidate) {
            if (file_exists($candidate)) {
                return response()->file($candidate, ['Content-Type' => 'text/html']);
            }
        }

        return response('Tenant build not found.', 404);
    }

    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        if (Auth::guard('web')->attempt($request->only('email', 'password'), $request->boolean('remember'))) {
            if ($request->hasSession()) {
                $request->session()->regenerate();
            }

            $user = Auth::guard('web')->user();

            if ($user->tenant && $user->tenant->status !== 'active' && $user->tenant->status !== 'trial') {
                Auth::guard('web')->logout();
                return response()->json(['message' => 'Your account has been suspended.'], 403);
            }

            $token = $user->createToken('tenant-token')->plainTextToken;
            $userData = $user->load('tenant:id,business_name,slug,status');

            return response()->json([
                'token' => $token,
                'user'  => $userData,
                'data'  => [
                    'token' => $token,
                    'user'  => $userData,
                ],
            ]);
        }

        return response()->json(['message' => 'Invalid credentials.'], 401);
    }

    public function me(Request $request)
    {
        $user = Auth::guard('web')->user() ?? $request->user();
        if ($user) {
            $user->load('tenant:id,business_name,slug,status');
        }
        return response()->json($user);
    }

    public function logout(Request $request)
    {
        if ($user = $request->user()) {
            $user->currentAccessToken()?->delete();
        }

        Auth::guard('web')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Logged out.']);
    }

    public function resolveImpersonation(Request $request)
    {
        $request->validate([
            'token' => 'required|string',
        ]);

        $tokenStr = $request->input('token');
        $impersonationService = new \App\Services\Admin\ImpersonationService();
        $sessionData = $impersonationService->resolveToken($tokenStr);

        if (!$sessionData) {
            return response()->json(['message' => 'Invalid or expired impersonation token.'], 401);
        }

        $user = \App\Models\User::withoutGlobalScopes()
            ->where('tenant_id', $sessionData['tenant_id'])
            ->where('role', 'admin')
            ->first()
            ?? \App\Models\User::withoutGlobalScopes()
                ->where('tenant_id', $sessionData['tenant_id'])
                ->first();

        if (!$user) {
            $tenant = \App\Models\Tenant::find($sessionData['tenant_id']);
            if (!$tenant) {
                return response()->json(['message' => 'Tenant not found.'], 404);
            }
            $user = \App\Models\User::withoutGlobalScopes()->create([
                'tenant_id'     => $tenant->id,
                'name'          => $tenant->business_name ?? $tenant->name ?? 'Tenant Admin',
                'email'         => $tenant->email ?? ('admin_' . $tenant->id . '@vone.local'),
                'password_hash' => \Illuminate\Support\Facades\Hash::make(\Illuminate\Support\Str::random(16)),
                'role'          => 'admin',
                'is_active'     => true,
            ]);
        }

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        Auth::guard('web')->login($user);

        $token = $user->createToken('tenant-impersonation-token')->plainTextToken;
        $userData = $user->load('tenant:id,business_name,slug,status');

        return response()->json([
            'token' => $token,
            'user'  => $userData,
            'data'  => [
                'token' => $token,
                'user'  => $userData,
            ],
        ]);
    }
}
