<?php

namespace App\Http\Controllers\Admin\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AdminLoginController extends Controller
{
    public function show(Request $request)
    {
        if ($request->wantsJson()) {
            return response()->json(['message' => 'Admin login page']);
        }

        foreach ([
            public_path('admin.html'),
            base_path('admin.html'),
            base_path('public/admin.html'),
        ] as $candidate) {
            if (file_exists($candidate)) {
                return response()->file($candidate, ['Content-Type' => 'text/html']);
            }
        }

        return response('Admin build not found.', 404);
    }

    public function login(Request $request)
    {
        $request->validate([
            'email'    => 'required|email',
            'password' => 'required|string',
        ]);

        if (Auth::guard('admin')->attempt($request->only('email', 'password'), $request->boolean('remember'))) {
            $admin = Auth::guard('admin')->user();
            $token = $admin->createToken('admin-token')->plainTextToken;

            return response()->json([
                'token' => $token,
                'admin' => $admin,
                'data'  => [
                    'user'  => $admin,
                    'token' => $token,
                ],
            ]);
        }

        return response()->json(['message' => 'Invalid credentials.'], 401);
    }

    public function me(Request $request)
    {
        $admin = Auth::guard('admin')->user() ?? $request->user();
        return response()->json($admin);
    }

    public function logout(Request $request)
    {
        if ($user = $request->user()) {
            $user->currentAccessToken()?->delete();
        }

        return response()->json(['message' => 'Logged out.']);
    }
}
