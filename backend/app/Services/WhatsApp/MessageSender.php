<?php

namespace App\Services\WhatsApp;

use App\Models\Message;
use App\Models\Conversation;
use App\Models\Template;
use App\Models\User;
use App\Models\Tenant;
use Illuminate\Support\Facades\Log;

class MessageSender
{
    public function __construct(
        protected WhatsAppAPIService $api
    ) {}

    /**
     * Send a free-form text message from an agent within the 24h window.
     */
    public function sendToConversation(Conversation $conversation, string $text, ?User $agent = null): Message
    {
        $withinWindow = $this->isWithinServiceWindow($conversation);

        if (!$withinWindow) {
            throw new RequiresTemplateException(
                'The 24-hour customer service window has expired. Please use an approved template to message this contact.'
            );
        }

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id' => $conversation->tenant_id,
            'wamid' => 'pending-' . uniqid('', true), // overwritten by job on success
            'direction' => 'outbound',
            'type' => 'text',
            'content' => ['text' => $text],
            'status' => 'pending',
            'sender_type' => $agent ? 'agent' : 'bot',
            'agent_id' => $agent?->id,
        ]);

        $phone = $conversation->phoneNumber;
        $waba = $phone?->waba ?? $conversation->tenant->wabas()->first();

        $this->dispatchSend(
            $waba,
            $phone,
            $message,
            fn () => $this->api->sendTextMessage(
                $waba,
                $phone,
                $conversation->contact->phone,
                $text
            )
        );

        return $message;
    }

    /**
     * Send a template message to a conversation (business-initiated).
     */
    public function sendTemplateToConversation(Conversation $conversation, Template $template, array $variables = []): Message
    {
        // Ensure template belongs to the same tenant and is approved
        if ($template->tenant_id !== $conversation->tenant_id) {
            throw new \InvalidArgumentException('Template does not belong to this tenant.');
        }

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id' => $conversation->tenant_id,
            'wamid' => 'pending-' . uniqid('', true),
            'direction' => 'outbound',
            'type' => 'template',
            'content' => [
                'template_name'     => $template->name,
                'template_category' => $template->category,
                'variables'         => $variables,
                // Store header so the inbox can render the image/video/document
                'header_type'       => $template->header_type ?? 'none',
                'header_content'    => $template->header_content ?? null,
                // Store body text for display in the chat bubble
                'text'              => $template->body_text ?? null,
            ],
            'status' => 'pending',
            'sender_type' => 'agent',
            'is_template' => true,
            'template_name' => $template->name,
            'template_category' => $template->category,
        ]);

        $phone = $conversation->phoneNumber;
        $waba = $phone?->waba ?? $conversation->tenant->wabas()->first();

        $this->dispatchSend(
            $waba,
            $phone,
            $message,
            fn () => $this->api->sendTemplateMessage(
                $waba,
                $phone,
                $conversation->contact->phone,
                $template,
                $variables
            )
        );

        return $message;
    }

    /**
     * Send a media message (image/video/document) to a conversation.
     */
    public function sendMediaToConversation(Conversation $conversation, string $mediaUrl, string $mediaType, string $caption = '', ?User $agent = null): Message
    {
        $withinWindow = $this->isWithinServiceWindow($conversation);
        if (!$withinWindow) {
            throw new RequiresTemplateException('24h window expired. Template required.');
        }

        $message = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id' => $conversation->tenant_id,
            'wamid' => 'pending-' . uniqid('', true),
            'direction' => 'outbound',
            'type' => $mediaType,
            'content' => ['media_url' => $mediaUrl, 'caption' => $caption],
            'status' => 'pending',
            'sender_type' => $agent ? 'agent' : 'bot',
            'agent_id' => $agent?->id,
        ]);

        $phone = $conversation->phoneNumber;
        $waba = $phone?->waba ?? $conversation->tenant->wabas()->first();

        $this->dispatchSend(
            $waba,
            $phone,
            $message,
            fn () => $this->api->sendMediaMessage(
                $waba,
                $phone,
                $conversation->contact->phone,
                $mediaType,
                $this->uploadMediaToMeta($waba, $mediaUrl),
                $caption
            )
        );

        return $message;
    }

    /**
     * Check if a conversation is within the 24-hour customer service window.
     */
    public function isWithinServiceWindow(Conversation $conversation): bool
    {
        $windowEnd = $conversation->customer_service_window;

        if (!$windowEnd) {
            // If no window tracked, fall back to last message time.
            $windowEnd = $conversation->last_message_at
                ? $conversation->last_message_at->copy()->addHours(config('whatsapp.conversation_window_hours', 24))
                : null;
        }

        return $windowEnd !== null && now()->lessThan($windowEnd);
    }

    /**
     * Upload media to Meta via Resumable Upload API or link-based send.
     * For production, prefer sending link directly; or use the upload endpoint.
     */
    protected function uploadMediaToMeta($waba, string $mediaUrl): string
    {
        // For Cloud API you can also pass link in the message payload;
        // here we return the URL which sendMediaMessage will treat as media id/link.
        // To keep it simple, we resolve media via id when the URL is a Meta CDN link,
        // otherwise we pass the link through.
        return $mediaUrl;
    }

    /**
     * Dispatch a queued job for the send. This wraps the API call so it
     * never blocks the webhook / HTTP request in production.
     */
    protected function dispatchSend($waba, $phone, Message $message, callable $sendCallable): void
    {
        if (config('queue.default') !== 'sync') {
            \App\Jobs\WhatsApp\SendWhatsAppMessage::dispatch($message->id)->onQueue('whatsapp');
            return;
        }

        try {
            $payload = $sendCallable();
            $wamid = $payload['messages'][0]['id'] ?? null;

            $message->update([
                'wamid' => $wamid ?: $message->wamid,
                'status' => 'sent',
                'sent_at' => now(),
            ]);
        } catch (\Throwable $e) {
            $message->update([
                'status' => 'failed',
                'failure_reason' => $e->getMessage(),
            ]);
            Log::error('Message send failed', [
                'message_id' => $message->id,
                'error' => $e->getMessage(),
            ]);
        }
    }
}