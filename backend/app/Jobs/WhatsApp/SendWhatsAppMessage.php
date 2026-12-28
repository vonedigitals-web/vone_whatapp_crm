<?php

namespace App\Jobs\WhatsApp;

use App\Models\Message;
use App\Models\WABA;
use App\Models\PhoneNumber;
use App\Models\Conversation;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SendWhatsAppMessage implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;
    public int $timeout = 30;
    public array $backoff = [5, 15, 30, 60, 120];

    public function __construct(
        public int $messageId,
    ) {}

    public function handle(WhatsAppAPIService $api): void
    {
        $message = Message::with(['conversation.contact', 'conversation.phoneNumber.waba'])->find($this->messageId);

        if (!$message) {
            return;
        }

        $conversation = $message->conversation;
        $phone = $conversation->phoneNumber;
        $waba = $phone?->waba;

        if (!$waba || !$phone) {
            Log::warning('Cannot send message: WABA or PhoneNumber missing', ['message_id' => $this->messageId]);
            return;
        }

        $to = $conversation->contact->phone;

        // Encode message type & content.

        try {
            if ($message->is_template) {
                $template = \App\Models\Template::where('tenant_id', $conversation->tenant_id)
                    ->where('name', $message->content['template_name'] ?? '')
                    ->first();

                if (!$template) {
                    throw new \RuntimeException('Template record not found for sending.');
                }

                $variables = $message->content['variables'] ?? [];
                $response = $api->sendTemplateMessage($waba, $phone, $to, $template, $variables);
            } else {
                $response = match ($message->type) {
                    'text' => $api->sendTextMessage($waba, $phone, $to, $message->content['text'] ?? ''),
                    'image', 'video', 'audio', 'document' => $api->sendMediaMessage(
                        $waba,
                        $phone,
                        $to,
                        $message->type,
                        $message->content['media_id'] ?? ($message->content['url'] ?? ''),
                        $message->content['caption'] ?? '',
                        $message->content['filename'] ?? ''
                    ),
                    default => throw new \RuntimeException('Unsupported message type: ' . $message->type),
                };
            }

            $wamid = $response['messages'][0]['id'] ?? null;

            $message->update([
                'wamid' => $wamid ?: $message->wamid,
                'status' => 'sent',
                'sent_at' => now(),
            ]);

            Log::debug('Message sent to WhatsApp', ['message_id' => $this->messageId, 'wamid' => $wamid]);
        } catch (\Throwable $e) {
            $message->update([
                'status' => 'failed',
                'failure_reason' => $e->getMessage(),
            ]);

            Log::error('SendWhatsAppMessage failed', ['message_id' => $this->messageId, 'error' => $e->getMessage()]);

            throw $e; // rethrow for retry/backoff
        }
    }

    public function failed(\Throwable $e): void
    {
        // Permanent failure after all retries.
        Message::where('id', $this->messageId)->update([
            'status' => 'failed',
            'failure_reason' => $e->getMessage(),
        ]);
    }
}