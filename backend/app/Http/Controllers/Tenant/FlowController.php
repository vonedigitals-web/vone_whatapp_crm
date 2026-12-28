<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Flow;
use App\Models\FlowRun;
use App\Services\TenantMedia\TenantMediaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class FlowController extends Controller
{
    /**
     * List all flows for the tenant with execution and run counts.
     */
    public function index(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $flows = Flow::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->withCount(['runs' => function ($q) {
                $q->where('status', 'completed');
            }])
            ->withCount('runs')
            ->orderByDesc('updated_at')
            ->get()
            ->map(function ($f) {
                return [
                    'id'              => $f->id,
                    'name'            => $f->name,
                    'description'     => $f->description,
                    'trigger_type'    => $f->trigger_type,
                    'trigger_value'   => $f->trigger_value,
                    'trigger_config'  => $f->trigger_config,
                    'is_active'       => (bool) $f->is_active,
                    'flow_json'       => $f->flow_json ?: $f->flow_data,
                    'node_count'      => $f->node_count ?? count($f->flow_json['nodes'] ?? []),
                    'execution_count' => $f->runs_count ?: $f->execution_count ?: 0,
                    'completed_runs'  => $f->runs_count ?? 0,
                    'created_at'      => $f->created_at,
                    'updated_at'      => $f->updated_at,
                ];
            });

        return response()->json([
            'data'  => $flows,
            'flows' => $flows,
        ]);
    }

    /**
     * Create a new flow.
     */
    public function store(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'name'           => 'required|string|max:150',
            'description'    => 'nullable|string',
            'trigger_type'   => 'required|in:keyword,button_click,new_contact,no_reply_timeout',
            'trigger_value'  => 'nullable|string|max:255',
            'trigger_config' => 'nullable|array',
            'flow_json'      => 'nullable|array',
            'flow_data'      => 'nullable|array',
            'is_active'      => 'nullable|boolean',
        ]);

        $flowJson = $validated['flow_json'] ?? $validated['flow_data'] ?? [
            'nodes' => [
                [
                    'id'     => 'node_1',
                    'type'   => 'send_message',
                    'label'  => 'Welcome Message',
                    'x'      => 100,
                    'y'      => 100,
                    'config' => ['message' => 'Hello! Thanks for reaching out. How can we help you today?'],
                ],
            ],
            'edges' => [],
        ];

        $flow = Flow::create([
            'tenant_id'       => $tenantId,
            'name'            => $validated['name'],
            'description'     => $validated['description'] ?? null,
            'trigger_type'    => $validated['trigger_type'] ?? 'keyword',
            'trigger_value'   => $validated['trigger_value'] ?? null,
            'trigger_config'  => $validated['trigger_config'] ?? [],
            'flow_json'       => $flowJson,
            'flow_data'       => $flowJson,
            'node_count'      => count($flowJson['nodes'] ?? []),
            'execution_count' => 0,
            'is_active'       => $validated['is_active'] ?? true,
        ]);

        return response()->json([
            'data'    => $flow,
            'flow'    => $flow,
            'message' => 'Flow created successfully.',
        ], 201);
    }

    /**
     * Get a specific flow with full node & edge data.
     */
    public function show(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $flow = Flow::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $flowData = $flow->flow_json ?: $flow->flow_data ?: ['nodes' => [], 'edges' => []];

        return response()->json([
            'id'             => $flow->id,
            'name'           => $flow->name,
            'description'    => $flow->description,
            'trigger_type'   => $flow->trigger_type,
            'trigger_value'  => $flow->trigger_value,
            'trigger_config' => $flow->trigger_config,
            'is_active'      => (bool) $flow->is_active,
            'flow_json'      => $flowData,
            'flow_data'      => $flowData,
            'node_count'     => count($flowData['nodes'] ?? []),
            'created_at'     => $flow->created_at,
            'updated_at'     => $flow->updated_at,
        ]);
    }

    /**
     * Update flow details or save flow_json from the visual builder.
     */
    public function update(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $flow = Flow::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $update = [];
        if ($request->has('name')) $update['name'] = $request->input('name');
        if ($request->has('description')) $update['description'] = $request->input('description');
        if ($request->has('trigger_type')) $update['trigger_type'] = $request->input('trigger_type');
        if ($request->has('trigger_value')) $update['trigger_value'] = $request->input('trigger_value');
        if ($request->has('trigger_config')) $update['trigger_config'] = $request->input('trigger_config');
        if ($request->has('is_active')) $update['is_active'] = (bool) $request->input('is_active');
        
        if ($request->has('flow_json') || $request->has('flow_data')) {
            $jsonData = $request->input('flow_json', $request->input('flow_data'));
            $update['flow_json'] = $jsonData;
            $update['flow_data'] = $jsonData;
            $update['node_count'] = count($jsonData['nodes'] ?? []);
        }

        $flow->update($update);

        return response()->json([
            'data'    => $flow,
            'flow'    => $flow,
            'message' => 'Flow updated successfully.',
        ]);
    }

    /**
     * Toggle active state for a flow.
     */
    public function toggle(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $flow = Flow::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $flow->update([
            'is_active' => !$flow->is_active,
        ]);

        return response()->json([
            'id'        => $flow->id,
            'is_active' => (bool) $flow->is_active,
            'message'   => $flow->is_active ? 'Flow activated.' : 'Flow deactivated.',
        ]);
    }

    public function activate(Request $request, $id)
    {
        return $this->toggle($request, $id);
    }

    /**
     * View flow run history and drop-off stats.
     */
    public function runs(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $flow = Flow::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $runs = FlowRun::where('flow_id', $flow->id)
            ->with(['contact:id,name,phone'])
            ->orderByDesc('id')
            ->paginate($request->input('per_page', 25));

        $totalRuns = FlowRun::where('flow_id', $flow->id)->count();
        $completedRuns = FlowRun::where('flow_id', $flow->id)->where('status', 'completed')->count();
        $activeRuns = FlowRun::where('flow_id', $flow->id)->where('status', 'running')->count();
        $abandonedRuns = FlowRun::where('flow_id', $flow->id)->where('status', 'abandoned')->count();

        // Node drop-off statistics
        $nodeDropoffs = FlowRun::where('flow_id', $flow->id)
            ->whereNotNull('current_node_id')
            ->select('current_node_id', DB::raw('count(*) as count'))
            ->groupBy('current_node_id')
            ->get();

        return response()->json([
            'stats' => [
                'total_runs'     => $totalRuns,
                'completed_runs' => $completedRuns,
                'running_runs'   => $activeRuns,
                'abandoned_runs' => $abandonedRuns,
                'completion_pct' => $totalRuns > 0 ? round(($completedRuns / $totalRuns) * 100) : 0,
            ],
            'node_dropoffs' => $nodeDropoffs,
            'runs'          => $runs,
        ]);
    }

    /**
     * Delete a flow.
     */
    public function destroy(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $flow = Flow::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $flow->delete();

        return response()->json(['message' => 'Flow deleted successfully.']);
    }

    /**
     * Upload an image or media asset to use in flow nodes.
     */
    public function uploadMedia(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $request->validate([
            'file' => 'required|file|mimes:jpeg,png,jpg,gif,webp,svg,pdf,mp4|max:25600',
        ]);

        $file = $request->file('file');
        $ext = $file->getClientOriginalExtension() ?: 'png';
        $filename = 'flow_' . time() . '_' . Str::random(8) . '.' . $ext;

        $dir = TenantMediaService::directory($tenantId, 'flows');
        $path = $file->storeAs($dir, $filename, 'public');

        $targetDir = public_path('storage/' . $dir);
        if (!file_exists($targetDir)) {
            @mkdir($targetDir, 0755, true);
        }
        @copy(storage_path('app/public/' . $path), public_path('storage/' . $path));

        $url = asset('storage/' . $path);

        try {
            if (!\Illuminate\Support\Facades\Schema::hasColumn('ai_agent_configs', 'welcome_image_url')) {
                \Illuminate\Support\Facades\DB::statement("ALTER TABLE ai_agent_configs ADD COLUMN welcome_image_url VARCHAR(500) NULL AFTER handoff_message");
            }
        } catch (\Throwable $e) {}

        return response()->json([
            'status'   => 'success',
            'url'      => $url,
            'filename' => $file->getClientOriginalName(),
            'size'     => $file->getSize(),
        ]);
    }

    /**
     * Ensure database columns for image auto-reply exist.
     */
    public function fixSchema(Request $request)
    {
        $logs = [];
        try {
            if (!\Illuminate\Support\Facades\Schema::hasColumn('ai_agent_configs', 'welcome_image_url')) {
                \Illuminate\Support\Facades\DB::statement("ALTER TABLE ai_agent_configs ADD COLUMN welcome_image_url VARCHAR(500) NULL AFTER handoff_message");
                $logs[] = "Added ai_agent_configs.welcome_image_url";
            } else {
                $logs[] = "ai_agent_configs.welcome_image_url already exists";
            }
        } catch (\Throwable $e) {
            $logs[] = "Error: " . $e->getMessage();
        }

        return response()->json(['success' => true, 'logs' => $logs]);
    }
}
