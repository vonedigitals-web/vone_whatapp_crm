<?php

namespace App\Jobs\WhatsApp;

use App\Models\Message;
use App\Models\Conversation;
use App\Models\Tenant;
use App\Models\WABA;
use App\Models\PhoneNumber;
use App\Services\WhatsApp\WhatsAppAPIService;
use App\Services\WhatsApp\WebhookProcessor;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class ProcessInboundMessage implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;
    public int $timeout = 60;
    public array $backoff = [5, 15, 30, 60, 120];

    public function __construct(
        public int $tenantId,
        public array $payload,
    ) {}

    public function handle(WebhookProcessor $processor): void
    {
        $processor->process($this->tenantId, $this->payload);
    }

    public function failed(\Throwable $e): void
    {
        Log::error('Inbound webhook processing failed permanently', [
            'tenant_id' => $this->tenantId,
            'error' => $e->getMessage(),
        ]);
    }
}