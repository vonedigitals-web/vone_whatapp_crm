<?php

namespace App\Services\WhatsApp;

use App\Models\WABA;
use App\Models\PhoneNumber;
use App\Models\Template;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Support\Facades\Log;

class TemplateSyncService
{
    public function __construct(
        protected WhatsAppAPIService $api
    ) {}

    /**
     * Submit a template to Meta for approval.
     */
    public function submitToMeta(Template $template): Template
    {
        try {
            $waba = WABA::where('id', $template->waba_id)->first();
            $response = $this->api->submitTemplates($waba, $template);

            $template->update([
                'meta_template_id' => $response['id'] ?? null,
                'status' => 'pending',
                'meta_status' => 'PENDING',
            ]);

            return $template->fresh();
        } catch (WhatsAppAPIException $e) {
            $template->update([
                'status' => 'rejected',
                'rejection_reason' => $e->getMessage(),
            ]);
            Log::error('Template submit failed', [
                'template_id' => $template->id,
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }
    }

    /**
     * Sync a single template's approval status from Meta.
     */
    public function syncStatus(Template $template): Template
    {
        try {
            $waba = WABA::where('id', $template->waba_id)->first();
            $metaTemplate = $this->api->getTemplateStatus($waba, $template->name, $template->language);

            $metaStatus = $metaTemplate['status'] ?? 'PENDING';
            $mappedStatus = match ($metaStatus) {
                'APPROVED' => 'approved',
                'REJECTED' => 'rejected',
                default => 'pending',
            };

            $template->update([
                'meta_status' => $metaStatus,
                'status' => $mappedStatus,
                'rejection_reason' => $metaTemplate['reason'] ?? ($mappedStatus === 'rejected' ? 'Template was rejected by Meta' : null),
            ]);

            return $template->fresh();
        } catch (\Throwable $e) {
            Log::error('Template status sync failed', [
                'template_id' => $template->id,
                'error' => $e->getMessage(),
            ]);
            return $template;
        }
    }

    /**
     * Sync statuses for all templates in a WABA.
     */
    public function syncAll(WABA $waba): int
    {
        $count = 0;
        Template::where('waba_id', $waba->id)
            ->whereIn('status', ['pending', 'rejected'])
            ->chunkById(100, function ($templates) use (&$count) {
                foreach ($templates as $template) {
                    $this->syncStatus($template);
                    $count++;
                }
            });
        return $count;
    }

    /**
     * Validate a template is ready to be used for sending.
     */
    public function validateBeforeSend(Template $template): void
    {
        if ($template->status !== 'approved') {
            throw new WhatsAppAPIException(
                "Template '{$template->name}' is not approved for sending (current status: {$template->status})."
            );
        }
    }

    /**
     * Get a display-safe list of template variables for the UI.
     */
    public function getTemplateVariablesForUi(Template $template): array
    {
        return collect($template->variables ?? [])
            ->map(fn ($v) => [
                'name' => $v['name'] ?? '',
                'type' => $v['type'] ?? 'text',
                'example' => $v['example'] ?? '',
            ])
            ->values()
            ->all();
    }

    /**
     * Delete a template (local + Meta, if submit was made).
     */
    public function deleteFromMeta(Template $template): void
    {
        if (!$template->meta_template_id) {
            $template->delete();
            return;
        }

        $waba = WABA::where('id', $template->waba_id)->first();
        try {
            $this->api->getTemplateStatus($waba, $template->name, $template->language);
        } catch (\Throwable $e) {
            Log::warning('Could not confirm template on Meta before delete', ['error' => $e->getMessage()]);
        }

        $template->delete();
    }
}