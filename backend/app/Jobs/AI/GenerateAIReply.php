<?php

namespace App\Jobs\AI;

use App\Models\Message;
use App\Models\Conversation;
use App\Models\AIAgentConfig;
use App\Events\MessageSent;
use App\Services\AI\AIAgentService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class GenerateAIReply implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;
    public int $timeout = 60;
    public array $backoff = [3, 10, 30];

    public function __construct(
        public int $conversationId,
        public int $inboundMessageId,
    ) {}

    public function handle(AIAgentService $aiService): void
    {
        $conversation = Conversation::with('tenant')->find($this->conversationId);
        if (!$conversation) {
            return;
        }

        $config = AIAgentConfig::where('tenant_id', $conversation->tenant_id)->first();
        if (!$config?->is_enabled) {
            return;
        }

        $inbound = Message::find($this->inboundMessageId);
        if (!$inbound) {
            return;
        }

        // Check for explicit human-handoff keywords first.
        if ($this->wantsHuman($inbound->content['text'] ?? '', $config)) {
            $this->handoff($conversation);
            return;
        }

        $reply = $aiService->generateReply($conversation, $config);

        if ($reply->confidence >= $config->confidence_threshold) {
            $message = Message::create([
                'conversation_id' => $conversation->id,
                'tenant_id' => $conversation->tenant_id,
                'wamid' => 'ai-' . uniqid('', true),
                'direction' => 'outbound',
                'type' => 'text',
                'content' => ['text' => $reply->text],
                'status' => 'sent',
                'sender_type' => 'bot',
                'sent_at' => now(),
            ]);

            $conversation->update([
                'last_message_preview' => $reply->text,
                'last_message_at' => now(),
                'chat_mode' => 'bot',
            ]);

            $config->increment('messages_used');
            $config->increment('monthly_cost', $reply->cost ?? 0);
        } else {
            $this->handoff($conversation);
        }
    }

    protected function wantsHuman(string $text, AIAgentConfig $config): bool
    {
        $lower = mb_strtolower(trim($text));
        foreach ($config->auto_handoff_keywords ?? ['agent', 'human'] as $keyword) {
            if (str_contains($lower, mb_strtolower($keyword))) {
                return true;
            }
        }
        return false;
    }

    protected function handoff(Conversation $conversation): void
    {
        $conversation->update([
            'status' => 'needs_human',
            'chat_mode' => 'human',
        ]);

        $config = AIAgentConfig::where('tenant_id', $conversation->tenant_id)->first();
        $handoffText = $config?->handoff_message ?? 'Let me connect you with a human agent.';

        Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id' => $conversation->tenant_id,
            'wamid' => 'handoff-' . uniqid('', true),
            'direction' => 'outbound',
            'type' => 'text',
            'content' => ['text' => $handoffText],
            'status' => 'sent',
            'sender_type' => 'bot',
            'sent_at' => now(),
        ]);

        Log::info('AI handoff triggered', ['conversation_id' => $conversation->id]);
    }

    public function failed(\Throwable $e): void
    {
        $conversation = Conversation::find($this->conversationId);
        if ($conversation) {
            $conversation->update(['status' => 'needs_human', 'chat_mode' => 'human']);
        }
        Log::error('AI reply generation failed', [
            'conversation_id' => $this->conversationId,
            'error' => $e->getMessage(),
        ]);
    }
}