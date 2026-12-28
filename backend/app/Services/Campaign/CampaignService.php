<?php

namespace App\Services\Campaign;

use App\Models\Campaign;
use App\Models\Contact;
use App\Models\Segment;
use App\Models\Template;
use App\Jobs\Campaign\SendCampaignBatch;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class CampaignService
{
    /**
     * Create a campaign with a segment snapshot.
     */
    public function createCampaign(int $tenantId, array $data): Campaign
    {
        $segmentId = $data['segment_id'] ?? null;

        if (!empty($data['contact_ids']) && is_array($data['contact_ids'])) {
            $count = count($data['contact_ids']);
            $segment = Segment::create([
                'tenant_id' => $tenantId,
                'name'      => "Target Audience ({$count} contacts)",
                'filters'   => [
                    ['field' => 'id', 'operator' => 'in', 'value' => array_map('intval', $data['contact_ids'])],
                ],
            ]);
            $segmentId = $segment->id;
        }

        $campaign = Campaign::create([
            'tenant_id' => $tenantId,
            'name' => $data['name'],
            'template_id' => $data['template_id'],
            'segment_id' => $segmentId,
            'status' => $data['status'] ?? 'draft',
            'scheduled_at' => $data['scheduled_at'] ?? null,
        ]);

        if ($segmentId) {
            $campaign->total_contacts = count($this->segmentContactIds($segmentId));
            $campaign->save();
        } else {
            $campaign->total_contacts = Contact::where('tenant_id', $tenantId)->count();
            $campaign->save();
        }

        return $campaign;
    }

    /**
     * Launch a campaign: batch contacts and dispatch send jobs.
     */
    public function launch(Campaign $campaign): void
    {
        if ($campaign->segment_id) {
            $contactIds = $this->segmentContactIds($campaign->segment_id);
        } else {
            $contactIds = Contact::where('tenant_id', $campaign->tenant_id)
                ->pluck('id')
                ->all();
        }

        $campaign->update([
            'status' => 'sending',
            'started_at' => now(),
            'total_contacts' => count($contactIds),
        ]);

        $batches = array_chunk($contactIds, config('whatsapp.rate_limits.campaign_batch_size', 50));

        foreach ($batches as $i => $batchContactIds) {
            if ($campaign->fresh()->status === 'paused') {
                break;
            }

            if (config('queue.default') === 'sync') {
                SendCampaignBatch::dispatchSync($campaign->id, $batchContactIds);
            } else {
                SendCampaignBatch::dispatch($campaign->id, $batchContactIds)
                    ->delay(now()->addSeconds($i * 2));
            }
        }

        Log::info('Campaign launched', [
            'campaign_id' => $campaign->id,
            'batches' => count($batches),
            'contacts' => count($contactIds),
        ]);
    }

    /**
     * Pause a sending campaign.
     */
    public function pause(Campaign $campaign): Campaign
    {
        $campaign->update(['status' => 'paused']);
        return $campaign;
    }

    /**
     * Compute campaign analytics (sent/delivered/read/failed).
     */
    public function computeStats(Campaign $campaign): array
    {
        $stats = DB::table('messages')
            ->where('tenant_id', $campaign->tenant_id)
            ->where('template_name', $campaign->template?->name)
            ->selectRaw('
                COUNT(*) as total,
                SUM(CASE WHEN status IN ("sent","delivered","read") THEN 1 ELSE 0 END) as sent,
                SUM(CASE WHEN status = "delivered" THEN 1 ELSE 0 END) as delivered,
                SUM(CASE WHEN status = "read" THEN 1 ELSE 0 END) as read,
                SUM(CASE WHEN status = "failed" THEN 1 ELSE 0 END) as failed
            ')
            ->first();

        return [
            'sent' => (int) ($stats->sent ?? 0),
            'delivered' => (int) ($stats->delivered ?? 0),
            'read' => (int) ($stats->read ?? 0),
            'failed' => (int) ($stats->failed ?? 0),
            'total' => (int) ($stats->total ?? 0),
        ];
    }

    /**
     * Eval a segment's filter and return matching contact ids.
     */
    public function segmentContactIds(int $segmentId): array
    {
        $segment = Segment::find($segmentId);
        if (!$segment || empty($segment->filters)) {
            return [];
        }

        $query = Contact::where('tenant_id', $segment->tenant_id);

        foreach ($segment->filters as $filter) {
            $field = $filter['field'] ?? null;
            $operator = $filter['operator'] ?? 'eq';
            $value = $filter['value'] ?? null;

            match ($field) {
                'id' => $query->whereIn('id', (array) $value),
                'tags' => $query->whereJsonContains('tags', $value),
                'source' => $query->where('source', $value),
                'opt_in_status' => $query->where('opt_in_status', $value),
                'last_message_days' => $query->where('last_message_at', $operator, now()->subDays((int) $value)),
                'name' => $query->where('name', 'like', '%' . $value . '%'),
                'email' => $value !== null ? $query->whereNotNull('email') : null,
                default => null,
            };
        }

        return $query->pluck('id')->all();
    }
}