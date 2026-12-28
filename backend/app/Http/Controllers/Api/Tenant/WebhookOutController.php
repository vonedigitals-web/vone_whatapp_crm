<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\WebhookConfig;
use Illuminate\Http\Request;

class WebhookOutController extends Controller
{
    public function store(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $validated = $request->validate([
            'url'        => 'required|url',
            'events'     => 'required|array|min:1',
            'events.*'   => 'string|in:message.received,message.delivered,message.read,conversation.opened,contact.created',
            'is_active'  => 'boolean',
            'secret'     => 'nullable|string|max:255',
        ]);

        $secret = $validated['secret'] ?? \Illuminate\Support\Str::random(40);

        $config = WebhookConfig::updateOrCreate(
            ['tenant_id' => $tenantId],
            [
                'url'       => $validated['url'],
                'events'    => $validated['events'],
                'is_active' => $validated['is_active'] ?? true,
                'secret'    => $secret,
            ]
        );

        return response()->json([
            'data' => [
                'url'       => $config->url,
                'events'    => $config->events,
                'is_active' => $config->is_active,
                'secret'    => $secret,
                'created_at'=> $config->created_at,
                'updated_at'=> $config->updated_at,
            ],
        ]);
    }
}
