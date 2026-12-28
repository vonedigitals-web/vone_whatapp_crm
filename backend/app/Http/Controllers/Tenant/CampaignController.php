<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Campaign;
use App\Services\Campaign\CampaignService;
use Illuminate\Http\Request;

class CampaignController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $query = Campaign::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->with('template:id,name,category,language');

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        $campaigns = $query->orderByDesc('created_at')
            ->paginate($request->get('per_page', 25));

        return response()->json([
            'data' => $campaigns->items(),
            'meta' => [
                'current_page' => $campaigns->currentPage(),
                'last_page'    => $campaigns->lastPage(),
                'per_page'     => $campaigns->perPage(),
                'total'        => $campaigns->total(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'name'            => 'required|string|max:255',
            'description'     => 'nullable|string',
            'template_id'     => 'required|exists:templates,id',
            'contact_filter'  => 'nullable|array',
            'scheduled_at'    => 'nullable|date',
        ]);

        $campaignService = new CampaignService();
        $campaign = $campaignService->createCampaign($tenantId, $validated);

        return response()->json([
            'data'     => $campaign,
            'id'       => $campaign->id,
            'campaign' => $campaign,
        ], 201);
    }

    public function show(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $campaign = Campaign::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with('template:id,name,category,language')
            ->firstOrFail();

        $stats = [
            'total_contacts' => (int) ($campaign->total_contacts ?? 0),
            'sent'           => (int) ($campaign->sent_count ?? 0),
            'delivered'      => (int) ($campaign->delivered_count ?? 0),
            'failed'         => (int) ($campaign->failed_count ?? 0),
            'read'           => (int) ($campaign->read_count ?? 0),
        ];

        return response()->json([
            'data' => [
                'campaign' => $campaign,
                'stats'    => $stats,
                'progress' => [
                    'sent'  => (int) ($campaign->sent_count ?? 0),
                    'total' => (int) ($campaign->total_contacts ?? 0),
                ],
            ],
            'progress' => [
                'sent'  => (int) ($campaign->sent_count ?? 0),
                'total' => (int) ($campaign->total_contacts ?? 0),
            ],
            // Direct fields for versatile frontend parsing
            'id'             => $campaign->id,
            'name'           => $campaign->name,
            'status'         => $campaign->status,
            'template'       => $campaign->template,
            'template_id'    => $campaign->template_id,
            'scheduled_at'   => $campaign->scheduled_at,
            'started_at'     => $campaign->started_at,
            'cost'           => $campaign->cost,
            'total_contacts' => (int) ($campaign->total_contacts ?? 0),
            'sent_count'     => (int) ($campaign->sent_count ?? 0),
            'delivered_count'=> (int) ($campaign->delivered_count ?? 0),
            'read_count'     => (int) ($campaign->read_count ?? 0),
            'failed_count'   => (int) ($campaign->failed_count ?? 0),
            'campaign'       => $campaign,
            'stats'          => $stats,
        ]);
    }

    public function send(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $campaign = Campaign::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        if ($campaign->status === 'sent' || $campaign->status === 'completed') {
            return response()->json(['message' => 'Campaign already sent.'], 422);
        }

        $campaignService = new CampaignService();
        $campaignService->launch($campaign);

        return response()->json(['message' => 'Campaign launched.', 'data' => $campaign->fresh()]);
    }

    public function pause(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $campaign = Campaign::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        if (!in_array($campaign->status, ['sending', 'scheduled'])) {
            return response()->json(['message' => 'Campaign cannot be paused in current status.'], 422);
        }

        $campaignupdate = $campaign->update(['status' => 'paused']);

        return response()->json(['message' => 'Campaign paused.', 'data' => $campaign]);
    }
}
