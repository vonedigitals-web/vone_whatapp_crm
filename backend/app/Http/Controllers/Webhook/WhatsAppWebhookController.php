<?php

namespace App\Http\Controllers\Webhook;

use App\Http\Controllers\Controller;
use App\Jobs\WhatsApp\ProcessInboundMessage;
use App\Models\Tenant;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class WhatsAppWebhookController extends Controller
{
    /**
     * Meta GET verification challenge. Called when configuring the webhook
     * in the Meta Developer portal.
     */
    public function verify(Request $request, ?Tenant $tenant = null): Response
    {
        $mode = $request->query('hub_mode');
        $token = $request->query('hub_verify_token');
        $challenge = $request->query('hub_challenge');

        $validToken = config('whatsapp.webhook_verify_token') ?: env('WHATSAPP_WEBHOOK_VERIFY_TOKEN');

        if ($mode === 'subscribe' && !empty($validToken) && hash_equals($validToken, (string) $token)) {
            return response($challenge, 200);
        }

        Log::warning('WhatsApp webhook verification failed', [
            'mode' => $mode,
            'token' => $token,
        ]);

        return response('Verification failed', 403);
    }

    /**
     * Meta POSTs inbound messages / status updates here.
     *
     * Critical rules:
     *  1. Verify the X-Hub-Signature-256 HMAC.
     *  2. Return 200 < 5 seconds (never do heavy work inline).
     *  3. Dispatch to a queue worker for idempotent processing.
     */
    public function handle(Request $request, ?Tenant $tenant = null): Response
    {
        $api = app(WhatsAppAPIService::class);
        $appSecret = config('whatsapp.app_secret') ?: env('WHATSAPP_APP_SECRET');

        if (empty($appSecret) || !$request->hasHeader('X-Hub-Signature-256') || !$api->verifySignature($request, $appSecret)) {
            Log::warning('WhatsApp webhook rejected: missing or invalid signature');
            return response('Invalid signature', 403);
        }

        $payload = $request->all();

        $tenantId = $tenant?->id;
        if (!$tenantId) {
            $phoneId = $payload['entry'][0]['changes'][0]['value']['metadata']['phone_number_id'] ?? null;
            if ($phoneId) {
                $tenantId = \App\Models\PhoneNumber::withoutGlobalScopes()
                    ->where('phone_number_id', (string) $phoneId)
                    ->value('tenant_id');
            }
        }

        if (!$tenantId) {
            $wabaId = $payload['entry'][0]['id'] ?? null;
            if ($wabaId) {
                $tenantId = \App\Models\WABA::withoutGlobalScopes()
                    ->where('waba_id', (string) $wabaId)
                    ->value('tenant_id');
            }
        }

        if (!$tenantId) {
            Log::warning('WhatsApp webhook rejected: no matching tenant', [
                'phone_number_id' => $payload['entry'][0]['changes'][0]['value']['metadata']['phone_number_id'] ?? null,
                'waba_id' => $payload['entry'][0]['id'] ?? null,
            ]);
            return response('Tenant not found', 403);
        }

        // Store raw event for replay/debugging
        try {
            \App\Models\WebhookEvent::create([
                'tenant_id' => $tenantId,
                'source' => 'meta',
                'event_type' => $payload['entry'][0]['changes'][0]['field'] ?? 'messages',
                'payload' => $payload,
            ]);
        } catch (\Throwable $e) {}

        // Process message and trigger AI auto-reply immediately
        try {
            $processor = app(\App\Services\WhatsApp\WebhookProcessor::class);
            $processor->process($tenantId, $payload);
        } catch (\Throwable $e) {
            Log::error('Inbound webhook processing error', [
                'tenant_id' => $tenantId,
                'error' => $e->getMessage(),
            ]);
        }

        // Acknowledge immediately per Meta requirements
        return response('OK', 200);
    }
}