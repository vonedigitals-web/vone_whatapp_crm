<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Campaign;
use App\Models\Segment;
use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CampaignApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId();

        $query = Campaign::where('tenant_id', $tenantId)
            ->with([
                'template:id,tenant_id,name,language,category,status',
                'segment:id,tenant_id,name',
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $campaigns = $query->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => $campaigns->items(),
            'meta' => [
                'current_page' => $campaigns->currentPage(),
                'last_page' => $campaigns->lastPage(),
                'per_page' => $campaigns->perPage(),
                'total' => $campaigns->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'template_id' => [
                'required',
                'integer',
                function ($attribute, $value, $fail) use ($tenantId) {
                    $template = Template::where('id', $value)
                        ->where('tenant_id', $tenantId)
                        ->first();
                    if (!$template) {
                        $fail('The selected template is invalid or does not belong to this tenant.');
                    }
                },
            ],
            'segment_id' => [
                'required',
                'integer',
                function ($attribute, $value, $fail) use ($tenantId) {
                    $segment = Segment::where('id', $value)
                        ->where('tenant_id', $tenantId)
                        ->first();
                    if (!$segment) {
                        $fail('The selected segment is invalid or does not belong to this tenant.');
                    }
                },
            ],
            'scheduled_at' => 'nullable|date|after:now',
        ]);

        $segment = Segment::find($validated['segment_id']);

        $campaign = Campaign::create([
            'tenant_id' => $tenantId,
            'name' => $validated['name'],
            'template_id' => $validated['template_id'],
            'segment_id' => $validated['segment_id'],
            'status' => 'draft',
            'scheduled_at' => $validated['scheduled_at'] ?? null,
            'total_contacts' => $segment->contact_count ?? 0,
        ]);

        $campaign->load(['template:id,name,language,category', 'segment:id,name,contact_count']);

        return response()->json([
            'message' => 'Campaign draft created.',
            'data' => $campaign,
        ], 201);
    }

    public function tenantId(?\Illuminate\Http\Request $request = null): int
    {
        return parent::tenantId($request);
    }
}
