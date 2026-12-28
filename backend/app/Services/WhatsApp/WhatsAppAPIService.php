<?php

namespace App\Services\WhatsApp;

use App\Models\WABA;
use App\Models\PhoneNumber;
use App\Models\Template;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Crypt;


class RequiresTemplateException extends \Exception {}

class WhatsAppAPIService
{
    protected string $baseUrl;
    protected string $apiVersion;

    public function __construct()
    {
        $this->apiVersion = config('whatsapp.api_version', 'v21.0');
        $this->baseUrl = rtrim(config('whatsapp.graph_url'), '/') . '/' . $this->apiVersion;
    }

    /**
     * Decrypt the encrypted WABA token.
     */
    protected function getToken(?WABA $waba = null): string
    {
        if ($waba && !empty($waba->token_encrypted)) {
            try {
                return Crypt::decryptString($waba->token_encrypted);
            } catch (\Exception $e) {
                // fall through to system user token
            }
        }

        $sys = config('whatsapp.system_user_token');
        if (!empty($sys)) {
            return (string) $sys;
        }

        throw new WhatsAppAPIException('WABA access token is not configured.');
    }

    /**
     * Send a text message to a customer.
     */
    public function sendTextMessage(WABA $waba, PhoneNumber $phone, string $to, string $text): array
    {
        return $this->post(
            $waba,
            "/{$phone->phone_number_id}/messages",
            [
                'messaging_product' => 'whatsapp',
                'to' => $to,
                'type' => 'text',
                'text' => ['body' => $text, 'preview_url' => false],
            ]
        );
    }

    /**
     * Send a media message (image / video / document / audio / sticker).
     */
    public function sendMediaMessage(WABA $waba, PhoneNumber $phone, string $to, string $type, string $mediaId, string $caption = '', string $filename = ''): array
    {
        $cleanTo = preg_replace('/[^0-9]/', '', $to);
        if (strlen($cleanTo) === 11 && str_starts_with($cleanTo, '0')) {
            $cleanTo = '91' . substr($cleanTo, 1);
        } elseif (strlen($cleanTo) === 10) {
            $cleanTo = '91' . $cleanTo;
        }

        $payload = ['messaging_product' => 'whatsapp', 'to' => $cleanTo, 'type' => $type];

        $isUrl = str_starts_with($mediaId, 'http://') || str_starts_with($mediaId, 'https://');
        $media = $isUrl ? ['link' => $mediaId] : ['id' => $mediaId];

        if (!empty($caption)) {
            $media['caption'] = $caption;
        }
        if ($type === 'document' && !empty($filename)) {
            $media['filename'] = $filename;
        }

        $payload[$type] = $media;

        return $this->post($waba, "/{$phone->phone_number_id}/messages", $payload);
    }

    /**
     * Send a template message with personalized variables.
     */
    public function sendTemplateMessage(WABA $waba, PhoneNumber $phone, string $to, Template $template, array $variables = []): array
    {
        $components = [];

        if (in_array($template->header_type, ['image', 'video', 'document']) && !empty($template->header_content)) {
            $components[] = [
                'type' => 'header',
                'parameters' => [$this->headerParameter($template->header_type, $template->header_content)],
            ];
        } elseif ($template->header_type === 'text' && str_contains($template->header_content ?? '', '{{')) {
            $components[] = [
                'type' => 'header',
                'parameters' => [['type' => 'text', 'text' => $variables['header'] ?? 'Update']],
            ];
        }

        // Parse variables from template body (e.g. {{1}}, {{2}})
        preg_match_all('/\{\{(\d+)\}\}/', $template->body_text ?? '', $matches);
        $totalVars = !empty($matches[1]) ? max($matches[1]) : (is_array($template->variables) ? count($template->variables) : 0);

        if ($totalVars > 0) {
            $bodyParams = [];
            for ($i = 1; $i <= $totalVars; $i++) {
                $val = $variables[$i] ?? $variables["{{$i}}"] ?? $variables[(string)$i] ?? $variables['name'] ?? null;
                if ($val === null || $val === '') {
                    $val = match ($i) {
                        1 => $variables['name'] ?? 'Customer',
                        2 => '25',
                        3 => 'selected',
                        4 => 'FESTIVE25',
                        default => 'Special Offer',
                    };
                }
                $bodyParams[] = ['type' => 'text', 'text' => (string) $val];
            }
            $components[] = ['type' => 'body', 'parameters' => $bodyParams];
        }

        $cleanTo = preg_replace('/[^0-9]/', '', $to);
        if (strlen($cleanTo) === 11 && str_starts_with($cleanTo, '0')) {
            $cleanTo = '91' . substr($cleanTo, 1);
        } elseif (strlen($cleanTo) === 10) {
            $cleanTo = '91' . $cleanTo;
        }

        $payload = [
            'messaging_product' => 'whatsapp',
            'to' => $cleanTo,
            'type' => 'template',
            'template' => [
                'name' => $template->name,
                'language' => ['code' => $template->language],
            ],
        ];

        if (!empty($components)) {
            $payload['template']['components'] = $components;
        }

        return $this->post($waba, "/{$phone->phone_number_id}/messages", $payload);
    }

    protected function headerParameter(string $type, string $content): array
    {
        return match ($type) {
            'image', 'video', 'document' => ['type' => $type, $type => ['link' => $content]],
            default => ['type' => 'text', 'text' => $content],
        };
    }

    /**
     * Send an interactive message (buttons or list).
     */
    public function sendInteractiveMessage(WABA $waba, PhoneNumber $phone, string $to, array $body, array $interactive): array
    {
        return $this->post($waba, "/{$phone->phone_number_id}/messages", [
            'messaging_product' => 'whatsapp',
            'to' => $to,
            'type' => 'interactive',
            'interactive' => $interactive,
        ]);
    }

    /**
     * Send a location message.
     */
    public function sendLocationMessage(WABA $waba, PhoneNumber $phone, string $to, float $lat, float $lng, string $name = '', string $address = ''): array
    {
        return $this->post($waba, "/{$phone->phone_number_id}/messages", [
            'messaging_product' => 'whatsapp',
            'to' => $to,
            'type' => 'location',
            'location' => [
                'latitude' => $lat,
                'longitude' => $lng,
                'name' => $name,
                'address' => $address,
            ],
        ]);
    }

    /**
     * Mark a message as read.
     */
    public function markAsRead(WABA $waba, PhoneNumber $phone, string $messageId): array
    {
        return $this->post($waba, "/{$phone->phone_number_id}/messages", [
            'messaging_product' => 'whatsapp',
            'status' => 'read',
            'message_id' => $messageId,
        ]);
    }

    /**
     * Get a media URL from a media ID.
     */
    public function getMediaUrl(WABA $waba, string $mediaId): array
    {
        return $this->get($waba, "/{$mediaId}");
    }

    /**
     * Download media content from a URL.
     */
    public function downloadMedia(WABA $waba, PhoneNumber $phone, string $mediaId): ?string
    {
        try {
            $media = $this->getMediaUrl($waba, $mediaId);
            $url = $media['url'] ?? null;
            if (!$url) {
                return null;
            }
            $token = $this->getToken($waba);
            $response = Http::withToken($token)->get($url);
            return $response->successful() ? $response->body() : null;
        } catch (\Throwable $e) {
            Log::error('Media download failed: ' . $e->getMessage());
            return null;
        }
    }

    /**
     * Register a phone number with Meta.
     */
    public function registerPhone(WABA $waba, string $phoneNumberId, string $messagingProduct = 'whatsapp'): array
    {
        return $this->post($waba, "/{$phoneNumberId}/register", [
            'messaging_product' => $messagingProduct,
        ]);
    }

    /**
     * Request a verification code for a phone number.
     */
    public function requestPhoneCode(WABA $waba, string $phoneNumberId, string $codeMethod = 'SMS'): array
    {
        return $this->post($waba, "/{$phoneNumberId}/request_code", [
            'code_method' => $codeMethod,
            'language' => 'en',
        ]);
    }

    /**
     * Submit a template to Meta for approval.
     */
    public function submitTemplates(WABA $waba, Template $template): array
    {
        $components = [];

        if ($template->header_type !== 'none') {
            $header = ['type' => 'HEADER', 'format' => strtoupper($template->header_type)];
            if ($template->header_type === 'text') {
                $header['text'] = $template->header_content;
            }
            $components[] = $header;
        }

        $body = ['type' => 'BODY', 'text' => $template->body_text];
        if (!empty($template->variables)) {
            $body['example'] = ['body_text' => [collect($template->variables)->pluck('example')->values()->all()]];
        }
        $components[] = $body;

        if (!empty($template->footer_text)) {
            $components[] = ['type' => 'FOOTER', 'text' => $template->footer_text];
        }

        if (!empty($template->buttons)) {
            foreach ($template->buttons as $button) {
                $components[] = $this->buildButtonComponent($button, $template);
            }
        }

        $payload = [
            'name' => $template->name,
            'language' => $template->language,
            'category' => strtoupper($template->category),
            'components' => $components,
        ];

        return $this->post($waba, "/{$waba->waba_id}/message_templates", $payload, silent: !$this->isMarketingPaused($template));
    }

    protected function buildButtonComponent(array $button, Template $template): array
    {
        $type = $button['type'] ?? 'QUICK_REPLY';
        $component = ['type' => 'BUTTONS', 'buttons' => []];

        foreach ((array) ($button['items'] ?? [$button]) as $item) {
            $btn = ['type' => $type, 'text' => $item['text'] ?? ''];
            if ($type === 'URL' && isset($item['url'])) {
                $btn['url'] = $item['url'];
            }
            if ($type === 'PHONE_NUMBER') {
                $btn['phone_number'] = str_replace('+', '', $item['phone_number'] ?? '');
            }
            $component['buttons'][] = $btn;
        }

        return $component;
    }

    /**
     * Fetch the approval status of a template from Meta.
     */
    public function getTemplateStatus(WABA $waba, string $templateName, ?string $language = null): array
    {
        $params = ['name' => $templateName];
        if ($language) {
            $params['language'] = $language;
        }

        $response = $this->get($waba, "/{$waba->waba_id}/message_templates", $params);
        $data = $response['data'] ?? [];
        return $data[0] ?? [];
    }

    /**
     * Get the WABA verification status.
     */
    public function getWABAVerificationStatus(WABA $waba): array
    {
        $businessId = $this->getBusinessId($waba);
        return $this->get($waba, "/{$businessId}?fields=" . urlencode('verification_status,primary_funding_id,account_status'));
    }

    protected function getBusinessId(WABA $waba): string
    {
        $token = $this->getToken($waba);
        $response = Http::withToken($token)
            ->get("{$this->baseUrl}/" . $waba->waba_id . '/business_profile?fields=id');
        return $response->json()['id'] ?? $waba->waba_id;
    }

    /**
     * Request a display name / green tick change for a phone number.
     */
    public function changePhoneDisplayName(WABA $waba, string $phoneNumberId, string $name): array
    {
        return $this->post($waba, "/{$phoneNumberId}", [
            'verified_name' => $name,
        ]);
    }

    /**
     * Fetch programmatic analytics from Meta (messages, read rates).
     */
    public function fetchMetaAnalytics(WABA $waba, string $phoneNumberId, string $granularity = 'DAY', string $start = '', string $end = ''): array
    {
        $query = [
            'metric_types' => 'CONVERSATION',
            'granularity' => $granularity,
            'phone_numbers' => $phoneNumberId,
            'fields' => 'name,data',
        ];

        return $this->get($waba, '/analytics', $query);
    }

    /**
     * Verify the signature of a Meta webhook request.
     */
    public function verifySignature(Request $request, string $appSecret): bool
    {
        $signature = $request->header('X-Hub-Signature-256');
        if (empty($signature)) {
            return false;
        }

        $hash = 'sha256=' . hash_hmac('sha256', $request->getContent(), $appSecret);
        return hash_equals($hash, $signature);
    }

    /**
     * Extract the phone number ID from a webhook payload.
     */
    public function getPhoneNumberIDFromRequest(array $payload): ?string
    {
        return $payload['entry'][0]['changes'][0]['value']['metadata']['phone_number_id'] ?? null;
    }

    protected function post(WABA $waba, string $path, array $payload, bool $silent = false): array
    {
        $token = $this->getToken($waba);
        try {
            $response = Http::withToken($token)
                ->acceptJson()
                ->post("{$this->baseUrl}{$path}", $payload);

            if ($response->failed()) {
                $error = $response->json('error') ?? ['message' => $response->body()];
                throw new WhatsAppAPIException(
                    'Meta API error: ' . ($error['message'] ?? 'Unknown'),
                    $error,
                    $response->status()
                );
            }

            return $response->json();
        } catch (WhatsAppAPIException $e) {
            if (!$silent) {
                Log::error('WhatsApp API error', [
                    'path' => $path,
                    'error' => $e->metaError,
                ]);
            }
            throw $e;
        } catch (\Throwable $e) {
            Log::error('WhatsApp API connection error', ['path' => $path, 'error' => $e->getMessage()]);
            throw new WhatsAppAPIException('Failed to reach Meta API: ' . $e->getMessage());
        }
    }

    protected function get(WABA $waba, string $path, array $query = []): array
    {
        $token = $this->getToken($waba);
        $url = "{$this->baseUrl}{$path}";
        if (!empty($query)) {
            $url .= '?' . http_build_query($query);
        }

        try {
            $response = Http::withToken($token)->acceptJson()->get($url);
            if ($response->failed()) {
                $error = $response->json('error') ?? ['message' => $response->body()];
                throw new WhatsAppAPIException(
                    'Meta API error: ' . ($error['message'] ?? 'Unknown'),
                    $error,
                    $response->status()
                );
            }
            return $response->json();
        } catch (WhatsAppAPIException $e) {
            throw $e;
        } catch (\Throwable $e) {
            throw new WhatsAppAPIException('Failed to reach Meta API: ' . $e->getMessage());
        }
    }
}
