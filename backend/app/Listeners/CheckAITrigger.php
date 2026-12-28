<?php

namespace App\Listeners;

use App\Events\MessageReceived;
use App\Jobs\AI\ProcessAIResponse;
use App\Models\AIAgentConfig;

class CheckAITrigger
{
    public function handle(MessageReceived $event): void
    {
        if (! $event->tenantId) {
            return;
        }

        $config = AIAgentConfig::withoutGlobalScopes()
            ->where('tenant_id', $event->tenantId)
            ->first();

        if (! $config || ! $config->is_enabled) {
            return;
        }

        ProcessAIResponse::dispatch(
            conversationId: $event->conversationId,
            tenantId: $event->tenantId,
            message: $event->message,
        );
    }
}
