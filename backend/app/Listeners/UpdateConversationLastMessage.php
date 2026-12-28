<?php

namespace App\Listeners;

use App\Events\MessageReceived;
use App\Models\Conversation;

class UpdateConversationLastMessage
{
    public function handle(MessageReceived $event): void
    {
        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $event->tenantId)
            ->find($event->conversationId);

        if (! $conversation) {
            return;
        }

        $preview = $this->buildPreview($event->message);

        $conversation->update([
            'last_message_at' => now(),
            'last_message_preview' => $preview,
            'unread_count' => $conversation->unread_count + 1,
        ]);
    }

    protected function buildPreview(array $message): string
    {
        $type = $message['type'] ?? 'text';
        $content = $message['content'] ?? null;

        if (is_string($content)) {
            $text = $content;
        } elseif (is_array($content) && isset($content['text'])) {
            $text = (string) $content['text'];
        } else {
            switch ($type) {
                case 'image': $text = '[Image]'; break;
                case 'video': $text = '[Video]'; break;
                case 'audio': $text = '[Audio]'; break;
                case 'document': $text = '[Document]'; break;
                case 'location': $text = '[Location]'; break;
                case 'sticker': $text = '[Sticker]'; break;
                case 'reaction': $text = '[Reaction]'; break;
                case 'template': $text = '[Template]'; break;
                default: $text = '[Message]'; break;
            }
        }

        return mb_substr($text, 0, 255);
    }
}
