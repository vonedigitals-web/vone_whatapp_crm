<?php

namespace App\Jobs\WhatsApp;

use App\Models\Message;
use App\Models\Template;
use App\Models\WABA;
use App\Services\WhatsApp\TemplateSyncService;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;

class SyncTemplateStatus implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;
    public int $timeout = 30;

    public function __construct(
        public int $templateId,
    ) {}

    public function handle(TemplateSyncService $syncService): void
    {
        $template = Template::find($this->templateId);
        if (!$template) {
            return;
        }

        $syncService->syncStatus($template);

        Log::info('Template status synced', [
            'template_id' => $this->templateId,
            'status' => $template->fresh()->status,
        ]);
    }

    public function failed(\Throwable $e): void
    {
        Log::error('Template status sync job failed', [
            'template_id' => $this->templateId,
            'error' => $e->getMessage(),
        ]);
    }
}