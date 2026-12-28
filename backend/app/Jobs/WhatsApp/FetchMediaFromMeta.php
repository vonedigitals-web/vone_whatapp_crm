<?php

namespace App\Jobs\WhatsApp;

use App\Models\Message;
use App\Models\WABA;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

/**
 * Downloads media from Meta and stores it in the message content
 * (e.g., S3 URL) so we don't depend on Meta CDN links expiring.
 */
class FetchMediaFromMeta implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;
    public int $timeout = 120;

    public function __construct(
        public int $messageId,
        public string $mediaId,
    ) {}

    public function handle(WhatsAppAPIService $api): void
    {
        $message = Message::find($this->messageId);
        if (!$message) {
            return;
        }

        $waba = WABA::where('tenant_id', $message->tenant_id)->first();
        if (!$waba) {
            Log::warning('FetchMediaFromMeta: no WABA found', ['message_id' => $this->messageId]);
            return;
        }

        $body = $api->downloadMedia($waba, null, $this->mediaId);

        $content = $message->content ?? [];
        $content['downloaded'] = (bool) $body;
        $content['media_size_bytes'] = $body ? strlen($body) : null;

        $message->update(['content' => $content]);
    }

    public function failed(\Throwable $e): void
    {
        Log::error('FetchMediaFromMeta failed', [
            'message_id' => $this->messageId,
            'error' => $e->getMessage(),
        ]);
    }
}