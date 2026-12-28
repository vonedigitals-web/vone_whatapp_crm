<?php

namespace App\Services\WhatsApp;

use App\Models\WABA;
use App\Models\Template;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Crypt;
use App\Services\WhatsApp\Exceptions\WhatsAppAPIException;

class EmbeddedSignupService
{
    protected string $graphUrl;
    protected string $apiVersion;
    protected string $appId;
    protected string $appSecret;

    public function __construct()
    {
        $this->graphUrl = rtrim(config('whatsapp.graph_url') ?? 'https://graph.facebook.com', '/');
        $this->apiVersion = config('whatsapp.api_version', 'v20.0');
        $this->appId = (string) config('whatsapp.app_id');
        $this->appSecret = (string) config('whatsapp.app_secret');
    }

    /**
     * Exchange the short-lived code from Meta's embedded signup for
     * a long-lived access token.
     *
     * Meta embedded signup flow returns the code via postMessage on
     * the frontend, which sends it here.
     */
    public function exchangeCodeForToken(string $code, string $redirectUri = ''): array
    {
        $payload = [
            'client_id'     => $this->appId,
            'client_secret' => $this->appSecret,
            'code'          => $code,
        ];
        
        if ($redirectUri !== '') {
            $payload['redirect_uri'] = $redirectUri;
        }

        $response = Http::get("{$this->graphUrl}/{$this->apiVersion}/oauth/access_token", $payload);

        // If failed and redirect_uri was not set, try with redirect_uri = '' as required by some JS SDK configs
        if ($response->failed() && !isset($payload['redirect_uri'])) {
            $payload['redirect_uri'] = '';
            $response = Http::get("{$this->graphUrl}/{$this->apiVersion}/oauth/access_token", $payload);
        }

        // If still failed, try with grant_type = 'authorization_code'
        if ($response->failed()) {
            $payload['grant_type'] = 'authorization_code';
            $response = Http::get("{$this->graphUrl}/{$this->apiVersion}/oauth/access_token", $payload);
        }

        if ($response->failed()) {
            $errorMsg = $response->json('error.message') ?? $response->body() ?? 'Unknown error';
            $errorCode = (int) ($response->json('error.code') ?? 0);
            throw new WhatsAppAPIException(
                'Token exchange failed: ' . $errorMsg,
                $errorCode,
                $errorMsg,
                $response->json()
            );
        }

        return $response->json();
    }

    /**
     * Debug token endpoint - resolves which WABA ids the token can access.
     */
    public function debugToken(string $token): array
    {
        $response = Http::get("{$this->graphUrl}/{$this->apiVersion}/debug_token", [
            'input_token' => $token,
            'access_token' => $this->appId . '|' . $this->appSecret,
        ]);

        if ($response->failed()) {
            throw new WhatsAppAPIException('Debug token failed: ' . ($response->body() ?? 'Unknown'));
        }

        return $response->json('data', []);
    }

    /**
     * List Business components accessible by a system user token.
     */
    public function getAccessibleBusinesses(string $token): array
    {
        $response = Http::withToken($token)->get("{$this->graphUrl}/{$this->apiVersion}/me/businesses");

        if ($response->failed()) {
            throw new WhatsAppAPIException('Failed to fetch businesses: ' . $response->body());
        }

        return $response->json('data', []);
    }

    /**
     * Fetch all WABAs for the tenant's system user token.
     */
    public function getWABAs(string $token, string $businessId): array
    {
        $response = Http::withToken($token)->get("{$this->graphUrl}/{$this->apiVersion}/{$businessId}/owned_whatsapp_business_accounts");

        if ($response->failed()) {
            throw new WhatsAppAPIException('Failed to fetch WABAs: ' . $response->body());
        }

        return $response->json('data', []);
    }

    /**
     * Register the platform app as a subscriber for a WABA's webhooks.
     */
    public function registerWebhook(string $token, string $wabaId, string $webhookCallbackUrl, string $verifyToken): array
    {
        $response = Http::withToken($token)->post("{$this->graphUrl}/{$this->apiVersion}/{$wabaId}/subscribed_apps", [
            'verify_token' => $verifyToken,
        ]);

        if ($response->failed()) {
            throw new WhatsAppAPIException('Webhook registration failed: ' . $response->body());
        }

        return $response->json();
    }

    /**
     * Configure the app webhook subscription fields for messages.
     * This is a platform-level config (done once by the platform, not per tenant).
     */
    public function configureAppWebhookSubscription(string $webhookCallbackUrl): array
    {
        $response = Http::post("{$this->graphUrl}/{$this->apiVersion}/" . config('whatsapp.app_id') . '/subscriptions', [
            'object' => 'whatsapp_business_account',
            'callback_url' => $webhookCallbackUrl,
            'access_token' => $this->appId . '|' . $this->appSecret,
            'verify_token' => config('whatsapp.webhook_verify_token'),
            'fields' => 'messages,message_template_status_update,account_update',
        ]);

        if ($response->failed()) {
            throw new WhatsAppAPIException('App subscription failed: ' . $response->body());
        }

        return $response->json();
    }

    /**
     * Build a long-lived System User token.
     */
    public function exchangeForLongLivedToken(string $shortLivedToken): array
    {
        $response = Http::get("{$this->graphUrl}/{$this->apiVersion}/oauth/access_token", [
            'client_id'         => $this->appId,
            'client_secret'     => $this->appSecret,
            'grant_type'        => 'fb_exchange_token',
            'fb_exchange_token' => $shortLivedToken,
        ]);

        if ($response->failed()) {
            $errorMsg = $response->json('error.message') ?? $response->body() ?? 'Unknown';
            $errorCode = (int) ($response->json('error.code') ?? 0);
            throw new WhatsAppAPIException('Long-lived token exchange failed: ' . $errorMsg, $errorCode, $errorMsg, $response->json());
        }

        return $response->json();
    }

    /**
     * Encrypt a token using Laravel's Crypt (AES-256-CBC) for storage.
     */
    public function encryptToken(string $token): string
    {
        return Crypt::encryptString($token);
    }

    /**
     * Decrypt a stored token.
     */
    public function decryptToken(string $token): string
    {
        return Crypt::decryptString($token);
    }

    /**
     * Inspect token health, validity, and expiry.
     */
    public function validateToken(string $token): array
    {
        try {
            $debug = $this->debugToken($token);
            $isValid = (bool) ($debug['is_valid'] ?? false);
            $expiresAtTimestamp = $debug['expires_at'] ?? 0;
            $expiresAt = $expiresAtTimestamp > 0 ? \Carbon\Carbon::createFromTimestamp($expiresAtTimestamp) : null;
            $scopes = $debug['scopes'] ?? [];

            return [
                'valid' => $isValid,
                'expires_at' => $expiresAt,
                'is_never_expiring' => $expiresAtTimestamp === 0,
                'scopes' => $scopes,
                'raw' => $debug,
            ];
        } catch (\Throwable $e) {
            return [
                'valid' => false,
                'error' => $e->getMessage(),
                'expires_at' => null,
                'is_never_expiring' => false,
                'scopes' => [],
            ];
        }
    }

    /**
     * Check a WABA model's token health and refresh metadata in DB.
     */
    public function checkAndRefreshToken(WABA $waba): array
    {
        if (empty($waba->token_encrypted)) {
            return [
                'status' => 'missing_token',
                'message' => 'No token configured for this WABA.',
                'valid' => false,
            ];
        }

        try {
            $token = $this->decryptToken($waba->token_encrypted);
        } catch (\Throwable $e) {
            return [
                'status' => 'decrypt_error',
                'message' => 'Failed to decrypt WABA token: ' . $e->getMessage(),
                'valid' => false,
            ];
        }

        $health = $this->validateToken($token);

        if (!$health['valid']) {
            $waba->status = 'token_expired';
            $waba->saveQuietly();

            return [
                'status' => 'invalid',
                'message' => $health['error'] ?? 'Token is invalid or expired with Meta.',
                'valid' => false,
            ];
        }

        // Update token expiration metadata
        if ($health['expires_at']) {
            $waba->token_expires_at = $health['expires_at'];
        }

        if ($waba->status === 'token_expired') {
            $waba->status = 'active';
        }

        $waba->saveQuietly();

        return [
            'status' => 'active',
            'valid' => true,
            'is_never_expiring' => $health['is_never_expiring'],
            'expires_at' => $health['expires_at']?->toIso8601String(),
            'scopes' => $health['scopes'],
        ];
    }
}