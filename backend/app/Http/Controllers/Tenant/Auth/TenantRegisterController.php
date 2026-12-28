<?php

namespace App\Http\Controllers\Tenant\Auth;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use App\Models\Tenant;
use App\Models\User;
use App\Mail\WelcomeEmail;

class TenantRegisterController extends Controller
{
    public function register(Request $request)
    {
        $request->validate([
            'business_name' => 'required|string|max:255',
            'name'          => 'required|string|max:255',
            'email'         => 'required|email|unique:users,email|unique:tenants,email',
            'password'      => 'required|string|min:8',
        ]);

        $slug = Str::slug($request->business_name);
        $originalSlug = $slug;
        $count = 1;
        while (Tenant::where('slug', $slug)->exists()) {
            $slug = $originalSlug . '-' . $count++;
        }

        // Create Tenant
        $tenant = Tenant::create([
            'uuid'              => (string) Str::uuid(),
            'name'              => $request->name,
            'slug'              => $slug,
            'email'             => $request->email,
            'password_hash'     => Hash::make($request->password),
            'business_name'     => $request->business_name,
            'status'            => 'trial',
            'trial_ends_at'     => now()->addDays(14),
        ]);

        // Create User
        $user = User::withoutGlobalScopes()->create([
            'tenant_id'     => $tenant->id,
            'name'          => $request->name,
            'email'         => $request->email,
            'password_hash' => Hash::make($request->password),
            'role'          => 'admin',
            'is_active'     => true,
        ]);
        
        // Log the user in
        Auth::guard('web')->login($user);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }
        
        $token = $user->createToken('tenant-token')->plainTextToken;
        $userData = $user->load('tenant:id,business_name,slug,status');

        try {
            Mail::to($request->email)->send(new WelcomeEmail($request->name, $request->email, $request->password));
        } catch (\Exception $e) {
            // Log or silently ignore email failure so registration still succeeds
        }

        return response()->json([
            'message' => 'Registration successful.',
            'token'   => $token,
            'user'    => $userData,
        ], 201);
    }
}
