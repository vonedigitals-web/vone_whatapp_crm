<?php

namespace App\Jobs\AI;

use App\Models\AnalyticsDaily;
use App\Models\AIAgentConfig;
use App\Models\Message;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessAIResponse implements ShouldQueue
{
    use Queueable;

    public function __construct(
        public int $conversationId,
        public int $tenantId,
        public array $message,
    ) {
    }

    public function handle(): void
    {
        $config = AIAgentConfig::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId)
            ->where('is_enabled', true)
            ->first();

        if (! $config) {
            return;
        }

        $incoming = $this->extractText($this->message);

        if ($this->shouldHandoff($config, $incoming)) {
            $this->recordAnalytics();
            $this->markChatModeHuman();

            return;
        }

        $this->recordAnalytics();

        Log::info('AI response processing queued', [
            'conversation_id' => $this->conversationId,
            'tenant_id' => $this->tenantId,
        ]);
    }

    protected function extractText(array $message): ?string
    {
        $content = $message['content'] ?? null;

        if (is_string($content)) {
            return $content;
        }

        if (is_array($content) && isset($content['text'])) {
            return (string) $content['text'];
        }

        return null;
    }

    protected function shouldHandoff(AIAgentConfig $config, ?string $text): bool
    {
        if ($text === null) {
            return false;
        }

        foreach ($config->auto_handoff_keywords ?? config('ai.auto_handoff_keywords', []) as $keyword) {
            if (stripos($text, $keyword) !== false) {
                return true;
            }
        }

        return false;
    }

    protected function markChatModeHuman(): void
    {
        DB::table('conversations')
            ->where('id', $this->conversationId)
            ->where('tenant_id', $this->tenantId)
            ->update([
                'chat_mode' => 'human',
                'status' => 'needs_human',
            ]);
    }

    protected function recordAnalytics(): void
    {
        $record = AnalyticsDaily::withoutGlobalScopes()
            ->firstOrNew([
                'tenant_id' => $this->tenantId,
                'date' => now()->toDateString(),
            ]);

        $record->ai_messages = DB::raw('COALESCE(ai_messages, 0) + 1');
        $record->save();

        Message::withoutGlobalScopes()
            ->where('id', $this->message['id'] ?? 0)
            ->where('tenant_id', $this->tenantId)
            ->update(['sender_type' => 'bot']);
    }
}
