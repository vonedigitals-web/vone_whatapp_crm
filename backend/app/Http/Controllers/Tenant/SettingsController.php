<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\WebhookConfig;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class SettingsController extends Controller
{
    public function profile(Request $request)
    {
        $user = auth('web')->user();

        $validated = $request->validate([
            'name'  => 'sometimes|string|max:255',
            'email' => 'sometimes|email|unique:users,email,' . $user->id,
        ]);

        $user->update($validated);

        return response()->json(['data' => $user->fresh()->load('tenant')]);
    }

    public function password(Request $request)
    {
        $user = auth('web')->user();

        $request->validate([
            'current_password' => 'required',
            'password'         => 'required|string|min:8|confirmed',
        ]);

        if (!Hash::check($request->current_password, $user->password)) {
            return response()->json(['message' => 'Current password is incorrect.'], 422);
        }

        $user->update(['password' => Hash::make($request->password)]);

        return response()->json(['message' => 'Password updated.']);
    }

    public function integrations()
    {
        $tenantId = auth('web')->user()->tenant_id;

        $webhookConfig = WebhookConfig::where('tenant_id', $tenantId)->first();

        return response()->json([
            'data' => [
                'webhook_out' => $webhookConfig ? [
                    'url'      => $webhookConfig->url,
                    'secret'   => '••••••••',
                    'events'   => $webhookConfig->events,
                    'is_active'=> $webhookConfig->is_active,
                    'created_at' => $webhookConfig->created_at,
                ] : null,
            ],
        ]);
    }

    public function index(Request $request)
    {
        $user = auth('web')->user() ?? auth()->user();
        $tenant = $user?->tenant;

        return response()->json([
            'data' => [
                'user'          => $user,
                'tenant'        => $tenant,
                'business_name' => $tenant?->business_name ?? $tenant?->name ?? 'WhatsApp CRM',
                'email'         => $user?->email ?? '',
                'timezone'      => $tenant?->timezone ?? 'Asia/Kolkata',
                'currency'      => $tenant?->currency ?? 'INR',
                'status'        => $tenant?->status ?? 'active',
            ],
        ]);
    }

    public function updateProfile(Request $request)
    {
        return $this->profile($request);
    }

    public function updatePassword(Request $request)
    {
        return $this->password($request);
    }

    public function configureWebhookOut(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $validated = $request->validate([
            'url'        => 'required|url',
            'events'     => 'nullable|array',
            'is_active'  => 'nullable|boolean',
            'secret'     => 'nullable|string',
        ]);

        $config = WebhookConfig::updateOrCreate(
            ['tenant_id' => $tenantId],
            [
                'url'       => $validated['url'],
                'events'    => $validated['events'] ?? ['message.received', 'message.delivered'],
                'is_active' => $validated['is_active'] ?? true,
                'secret'    => $validated['secret'] ?? \Illuminate\Support\Str::random(32),
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Outbound webhook configured successfully.',
            'data'    => $config,
        ]);
    }
}
