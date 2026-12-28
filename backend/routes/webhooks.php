<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Webhook\WhatsAppWebhookController;
use App\Http\Controllers\Api\Public\WebhookReceiverController;
use App\Http\Controllers\Api\Tenant\WebhookOutController;

/*
|--------------------------------------------------------------------------
| PUBLIC WEBHOOKS (no auth guard - verified by HMAC / shared secret)
|--------------------------------------------------------------------------
*/

// Meta WhatsApp Cloud API webhook - verification + event delivery.
Route::get('/webhook/whatsapp/{tenant?}', [WhatsAppWebhookController::class, 'verify'])->name('webhook.whatsapp.verify');
Route::post('/webhook/whatsapp/{tenant?}', [WhatsAppWebhookController::class, 'handle'])->name('webhook.whatsapp.handle');
Route::get('/api/whatsapp/webhook', [WhatsAppWebhookController::class, 'verify']);
Route::post('/api/whatsapp/webhook', [WhatsAppWebhookController::class, 'handle']);

// Razorpay subscription webhook.
Route::post('/webhook/razorpay', function (\Illuminate\Http\Request $request) {
    $service = app(\App\Services\Billing\RazorpayService::class);

    if (!$service->verifyWebhook($request->getContent(), $request->header('X-Razorpay-Signature'))) {
        return response('Invalid signature', 403);
    }

    $service->handleWebhook($request->input('event'), $request->all());

    return response('OK', 200);
})->name('webhook.razorpay');

// Stripe webhook.
Route::post('/webhook/stripe', function (\Illuminate\Http\Request $request) {
    $service = app(\App\Services\Billing\StripeService::class);

    $signature = $request->header('Stripe-Signature');
    if (!$service->verifyWebhook($request->getContent(), $signature, config('services.stripe.webhook_secret') ?? env('STRIPE_WEBHOOK_SECRET'))) {
        return response('Invalid signature', 403);
    }

    $event = $request->input('type');
    $service->handleWebhook($event, $request->all());

    return response('OK', 200);
})->name('webhook.stripe');

// Client integrations: inject chat events from their own systems (n8n/Zapier).
Route::post('/webhook/inbound/{slug}', [WebhookReceiverController::class, 'store'])->name('webhook.inbound');

/*
|--------------------------------------------------------------------------
| SANCTUM API (SPA consumes these)
|--------------------------------------------------------------------------
*/
Route::prefix('api')->group(function () {
    Route::middleware('auth:sanctum')->group(function () {
        // Tenant webhook-out configuration.
        Route::post('/tenant/webhook-out', [WebhookOutController::class, 'store'])->name('api.webhook-out.store');
    });
});