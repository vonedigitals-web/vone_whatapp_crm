<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Template;
use App\Models\WABA;
use App\Services\TenantMedia\TenantMediaService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class TemplateController extends Controller
{
    /**
     * List templates. If tenant has 0 templates or auto_sync is requested,
     * it automatically pulls live templates from the connected Meta Business Account.
     */
    public function index(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);

        // Only auto-sync from Meta if tenant has 0 templates or sync parameter is explicitly passed
        $existingCount = Template::withoutGlobalScopes()->where('tenant_id', $tenantId)->count();
        if ($existingCount === 0 || $request->boolean('sync')) {
            try {
                $this->performSyncFromMeta($tenantId);
            } catch (\Throwable $e) {
                Log::warning('Real-time sync from Meta failed: ' . $e->getMessage());
            }
        }

        $query = Template::withoutGlobalScopes()->where('tenant_id', $tenantId);

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        if ($request->filled('category') && $request->category !== 'all') {
            $query->where('category', $request->category);
        }

        $allTemplates = Template::withoutGlobalScopes()->where('tenant_id', $tenantId);
        $totalCount = (clone $allTemplates)->count();
        $approvedCount = (clone $allTemplates)->where('status', 'approved')->count();
        $marketingCount = (clone $allTemplates)->where('category', 'marketing')->count();
        $utilityCount = (clone $allTemplates)->where('category', 'utility')->count();

        $templates = $query->orderByDesc('created_at')
            ->paginate($request->get('per_page', 100));

        return response()->json([
            'data' => $templates->items(),
            'counts' => [
                'total'     => $totalCount,
                'approved'  => $approvedCount,
                'marketing' => $marketingCount,
                'utility'   => $utilityCount,
            ],
            'meta' => [
                'current_page' => $templates->currentPage(),
                'last_page'    => $templates->lastPage(),
                'per_page'     => $templates->perPage(),
                'total'        => $templates->total(),
            ],
        ]);
    }

    /**
     * Create a template and AUTOMATICALLY submit it to Meta Cloud API for live approval.
     */
    public function store(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);

        // Pre-process buttons if sent as JSON string via FormData
        if (is_string($request->input('buttons'))) {
            $decoded = json_decode($request->input('buttons'), true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $request->merge(['buttons' => $decoded]);
            } else {
                $request->merge(['buttons' => []]);
            }
        }

        // Pre-process samples if sent as JSON string via FormData
        if (is_string($request->input('samples'))) {
            $decoded = json_decode($request->input('samples'), true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $request->merge(['samples' => $decoded]);
            }
        }

        // Remove header_file if not an uploaded file so 'file' validation passes
        if (!$request->hasFile('header_file')) {
            $request->request->remove('header_file');
        }

        $validated = $request->validate([
            'name'           => 'required|string|max:255',
            'category'       => 'required|string|in:marketing,utility,authentication',
            'language'       => 'required|string|max:10',
            'body_text'      => 'required|string',
            'header_type'    => 'sometimes|nullable|string',
            'header_content' => 'sometimes|nullable|string',
            'header_file'    => 'sometimes|nullable|file|max:20480',
            'footer_text'    => 'sometimes|nullable|string',
            'buttons'        => 'sometimes|nullable|array',
            'samples'        => 'sometimes|nullable|array',
        ]);

        if ($request->hasFile('header_file')) {
            $dir  = TenantMediaService::directory($tenantId, 'templates');
            $file = $request->file('header_file');
            $ext  = $file->getClientOriginalExtension() ?: 'png';
            $filename = time() . '_' . Str::random(10) . '.' . $ext;
            $path = $file->storeAs($dir, $filename, 'public');

            // Also copy directly to public/storage to ensure public access regardless of symlink status
            $targetDir = public_path('storage/' . $dir);
            if (!file_exists($targetDir)) {
                @mkdir($targetDir, 0755, true);
            }
            @copy(storage_path('app/public/' . $path), public_path('storage/' . $path));

            $validated['header_content'] = asset('storage/' . $path);
        }

        // Clean template name for Meta (letters, digits, underscores only; lowercase)
        $metaName = strtolower(preg_replace('/[^a-zA-Z0-9_]/', '_', $validated['name']));
        $metaName = trim($metaName, '_');

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();

        // Extract variables {{1}}, {{2}} from body text
        preg_match_all('/\{\{(\d+)\}\}/', $validated['body_text'], $matches);
        $variables = !empty($matches[0]) ? array_values(array_unique($matches[0])) : [];

        $template = Template::withoutGlobalScopes()->updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'name'      => $metaName,
            ],
            [
                'waba_id'        => $waba?->id ?? 1,
                'category'       => $validated['category'],
                'language'       => $validated['language'],
                'header_type'    => in_array($validated['header_type'] ?? 'none', ['none', 'text', 'image', 'video', 'document']) ? ($validated['header_type'] ?? 'none') : 'none',
                'header_content' => $validated['header_content'] ?? null,
                'body_text'      => $validated['body_text'],
                'footer_text'    => $validated['footer_text'] ?? null,
                'buttons'        => !empty($validated['buttons']) ? $this->sanitizeButtons($validated['buttons']) : [],
                'variables'      => $variables,
                'status'         => 'pending',
                'meta_status'    => 'PENDING',
            ]
        );

        // Directly submit template to Meta Graph API
        $samples = $request->input('samples', []);
        $metaResult = $this->submitDirectlyToMeta($template, $waba, is_array($samples) ? $samples : []);

        if ($metaResult['success']) {
            $template->update([
                'meta_template_id' => $metaResult['meta_template_id'] ?? null,
                'status'           => $metaResult['status'] ?? 'pending',
                'meta_status'      => strtoupper($metaResult['status'] ?? 'pending'),
                'rejection_reason' => null,
            ]);

            return response()->json([
                'data'    => $template->fresh(),
                'message' => 'Template created and automatically submitted to Meta Business Account for approval!',
                'meta'    => $metaResult,
            ], 201);
        } else {
            // Created locally, but Meta returned a requirement
            $template->update([
                'status'           => 'rejected',
                'rejection_reason' => $metaResult['error'] ?? 'Meta submission failed',
            ]);

            return response()->json([
                'data'    => $template->fresh(),
                'message' => 'Template saved, but Meta returned: ' . ($metaResult['error'] ?? 'Unknown error'),
                'error'   => $metaResult['error'] ?? null,
            ], 201);
        }
    }

    public function show(Request $request, $id)
    {
        $tenantId = $this->resolveTenantId($request);

        $template = Template::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        return response()->json(['data' => $template]);
    }

    public function update(Request $request, $id)
    {
        $tenantId = $this->resolveTenantId($request);

        $template = Template::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        // Pre-process buttons if sent as JSON string via FormData
        if (is_string($request->input('buttons'))) {
            $decoded = json_decode($request->input('buttons'), true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $request->merge(['buttons' => $decoded]);
            } else {
                $request->merge(['buttons' => []]);
            }
        }

        // Pre-process samples if sent as JSON string via FormData
        if (is_string($request->input('samples'))) {
            $decoded = json_decode($request->input('samples'), true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $request->merge(['samples' => $decoded]);
            }
        }

        // Remove header_file if not an uploaded file so 'file' validation passes
        if (!$request->hasFile('header_file')) {
            $request->request->remove('header_file');
        }

        $validated = $request->validate([
            'category'       => 'sometimes|string|in:marketing,utility,authentication',
            'language'       => 'sometimes|string|max:10',
            'body_text'      => 'sometimes|string',
            'header_type'    => 'sometimes|nullable|string',
            'header_content' => 'sometimes|nullable|string',
            'header_file'    => 'sometimes|nullable|file|max:20480',
            'footer_text'    => 'sometimes|nullable|string',
            'buttons'        => 'sometimes|nullable|array',
            'samples'        => 'sometimes|nullable|array',
            'status'         => 'sometimes|string',
            'meta_status'    => 'sometimes|string',
        ]);

        if ($request->hasFile('header_file')) {
            $dir  = TenantMediaService::directory($tenantId, 'templates');
            $file = $request->file('header_file');
            $ext  = $file->getClientOriginalExtension() ?: 'png';
            $filename = time() . '_' . Str::random(10) . '.' . $ext;
            $path = $file->storeAs($dir, $filename, 'public');

            // Also copy directly to public/storage to ensure public access regardless of symlink status
            $targetDir = public_path('storage/' . $dir);
            if (!file_exists($targetDir)) {
                @mkdir($targetDir, 0755, true);
            }
            @copy(storage_path('app/public/' . $path), public_path('storage/' . $path));

            $validated['header_content'] = asset('storage/' . $path);
        }

        if (isset($validated['header_type']) && $validated['header_type'] === 'none') {
            $validated['header_content'] = null;
        }

        if (!empty($validated['body_text'])) {
            preg_match_all('/\{\{(\d+)\}\}/', $validated['body_text'], $matches);
            $validated['variables'] = !empty($matches[0]) ? array_values(array_unique($matches[0])) : [];
        }

        if (isset($validated['buttons']) && is_array($validated['buttons'])) {
            $validated['buttons'] = $this->sanitizeButtons($validated['buttons']);
        }

        // Preserve approved status so broadcasting remains enabled
        if (!isset($validated['status']) && in_array(strtolower($template->status), ['approved', 'active'])) {
            $validated['status'] = 'approved';
            $validated['meta_status'] = 'APPROVED';
        }

        $template->update($validated);
        $fresh = $template->fresh();

        // If template has a meta_template_id and is connected to WABA, attempt updating components on Meta
        $metaUpdateResult = null;
        if (!empty($fresh->meta_template_id)) {
            $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first()
                ?? WABA::withoutGlobalScopes()->find($fresh->waba_id);
            if ($waba) {
                $samples = $request->input('samples', []);
                $metaUpdateResult = $this->updateTemplateOnMeta($fresh, $waba, is_array($samples) ? $samples : []);
            }
        }

        return response()->json([
            'data'        => $fresh,
            'message'     => 'Template updated successfully' . ($metaUpdateResult && ($metaUpdateResult['success'] ?? false) ? ' and synced with Meta!' : '!'),
            'meta_update' => $metaUpdateResult,
        ]);
    }

    public function submit($id)
    {
        $tenantId = $this->resolveTenantId(request());

        $template = Template::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

        // If template already has a meta_template_id or is pending/approved, sync its latest status from Meta
        if (!empty($template->meta_template_id) || strtolower($template->status) === 'pending') {
            return $this->syncStatus(request(), $id);
        }

        // Clean and format buttons to ensure valid E.164 phone numbers for Meta API
        if (!empty($template->buttons) && is_array($template->buttons)) {
            $template->update(['buttons' => $this->sanitizeButtons($template->buttons)]);
            $template->refresh();
        }

        $metaResult = $this->submitDirectlyToMeta($template, $waba);

        if ($metaResult['success']) {
            $template->update([
                'meta_template_id' => $metaResult['meta_template_id'] ?? $template->meta_template_id,
                'status'           => $metaResult['status'] ?? 'pending',
                'meta_status'      => strtoupper($metaResult['status'] ?? 'pending'),
                'rejection_reason' => null,
            ]);

            return response()->json(['data' => $template->fresh()]);
        }

        // If error indicates it already exists on Meta, sync it instead of failing
        if (str_contains(strtolower($metaResult['error'] ?? ''), 'already exists')) {
            return $this->syncStatus(request(), $id);
        }

        $template->update(['rejection_reason' => $metaResult['error'] ?? 'Submission failed']);

        return response()->json([
            'message' => 'Failed to submit to Meta: ' . ($metaResult['error'] ?? 'Unknown error'),
            'error'   => $metaResult['error'] ?? 'Unknown error',
        ], 422);
    }

    public function syncStatus(Request $request, $id)
    {
        $tenantId = $this->resolveTenantId($request);

        $template = Template::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first()
            ?? WABA::withoutGlobalScopes()->find($template->waba_id)
            ?? WABA::withoutGlobalScopes()->latest()->first();

        if (!$waba) {
            return response()->json(['error' => 'No WABA connected.'], 400);
        }

        $token = $this->resolveWabaToken($waba);
        $wabaId = $waba->waba_id;
        $apiVersion = config('whatsapp.api_version', 'v20.0') ?: 'v20.0';
        $graphUrl = rtrim(config('whatsapp.graph_url', 'https://graph.facebook.com'), '/');

        if (empty($token) || empty($wabaId)) {
            return response()->json(['error' => 'WhatsApp Cloud API token or WABA ID not configured.'], 400);
        }

        $metaData = null;

        // 1. Direct query by Meta template ID if available
        if (!empty($template->meta_template_id)) {
            try {
                $directRes = Http::withToken($token)->get("{$graphUrl}/{$apiVersion}/{$template->meta_template_id}");
                if ($directRes->successful() && $directRes->json('id')) {
                    $metaData = $directRes->json();
                }
            } catch (\Throwable $e) {
                Log::warning('Direct Meta template ID fetch exception', ['id' => $template->meta_template_id, 'err' => $e->getMessage()]);
            }
        }

        // 2. Query WABA message_templates endpoint
        if (!$metaData) {
            try {
                $response = Http::withToken($token)->get("{$graphUrl}/{$apiVersion}/{$wabaId}/message_templates", [
                    'name' => $template->name,
                ]);

                if ($response->successful()) {
                    $items = $response->json('data', []);
                    foreach ($items as $item) {
                        if (($item['name'] ?? '') === $template->name) {
                            $metaData = $item;
                            break;
                        }
                    }
                    if (!$metaData && !empty($items[0])) {
                        $metaData = $items[0];
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Meta message_templates list fetch exception: ' . $e->getMessage());
            }
        }

        if ($metaData) {
            $rawStatus = strtoupper($metaData['status'] ?? 'PENDING');
            $isApproved = in_array($rawStatus, ['APPROVED', 'ACTIVE', 'REINSTATED']);
            $isRejected = in_array($rawStatus, ['REJECTED', 'FAILED']);
            $enumMetaStatus = $isApproved ? 'APPROVED' : ($isRejected ? 'REJECTED' : 'PENDING');

            $template->update([
                'meta_template_id' => $metaData['id'] ?? $template->meta_template_id,
                'meta_status'      => $enumMetaStatus,
                'status'           => $isApproved ? 'approved' : ($isRejected ? 'rejected' : 'pending'),
                'rejection_reason' => $metaData['rejected_reason'] ?? $metaData['reason'] ?? null,
            ]);
        }

        return response()->json([
            'success' => true,
            'data'    => $template->fresh(),
            'message' => 'Template status synced: ' . strtoupper($template->fresh()->status),
        ]);
    }

    public function destroy(Request $request, $id)
    {
        $tenantId = $this->resolveTenantId($request);

        $template = Template::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        // Rule: Block deleting approved templates already used in broadcasts/campaigns
        $isUsed = \App\Models\Campaign::withoutGlobalScopes()
            ->where('template_id', $id)
            ->exists();

        if ($isUsed && in_array(strtolower($template->status), ['approved', 'active'])) {
            return response()->json([
                'error'   => 'template_in_use',
                'message' => 'Cannot delete an approved template that has been used in broadcasts/campaigns.',
            ], 422);
        }

        $template->delete();

        return response()->json(['success' => true, 'message' => 'Template deleted.']);
    }

    /**
     * Live sync endpoint called manually or on demand.
     */
    public function syncMeta(Request $request)
    {
        $tenantId = $this->resolveTenantId($request);
        $result = $this->performSyncFromMeta($tenantId);

        if (!$result['success']) {
            return response()->json([
                'success' => false,
                'message' => $result['error'] ?? 'Meta API error: Could not fetch templates.',
                'error'   => $result['error'] ?? null,
                'count'   => 0,
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => "Synced {$result['count']} live templates successfully from Meta.",
            'count'   => $result['count'],
        ]);
    }

    /**
     * Helper to pull all live message templates from Meta Graph API
     */
    protected function performSyncFromMeta($tenantId): array
    {
        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first();

        // If this user has not connected their Facebook/Meta account, do not sync
        if (!$waba) {
            return ['success' => false, 'count' => 0, 'error' => 'No WhatsApp Business Account connected in Settings.'];
        }

        $token = $this->resolveWabaToken($waba);
        $wabaId = $waba->waba_id;
        $apiVersion = config('whatsapp.api_version', 'v20.0') ?: 'v20.0';
        $graphUrl = rtrim(config('whatsapp.graph_url', 'https://graph.facebook.com'), '/');

        if (empty($token) || empty($wabaId)) {
            return ['success' => false, 'count' => 0, 'error' => 'WhatsApp Cloud API token or WABA ID not configured.'];
        }

        $response = Http::withToken($token)->get("{$graphUrl}/{$apiVersion}/{$wabaId}/message_templates", [
            'limit' => 100,
        ]);

        if ($response->failed()) {
            $errBody = $response->json('error.message') ?? $response->body();
            $subcode = $response->json('error.error_subcode');
            Log::warning("Meta sync templates failed for WABA {$wabaId}: " . $errBody);

            $userMessage = $errBody;
            $accountName = !empty($waba->business_name) ? $waba->business_name : 'your WhatsApp account';

            if ($subcode == 33 || str_contains($errBody, 'missing permissions') || str_contains($errBody, 'does not exist')) {
                $userMessage = "Meta Permission Error: System User token lacks asset permission for WABA '{$wabaId}'. In Meta Business Settings, go to System users > select your user > Assign Assets > WhatsApp accounts > '{$accountName}' > Toggle Full Control > Save.";
            } elseif (stripos($errBody, 'API access blocked') !== false) {
                $userMessage = "Meta API Access Blocked: Meta has restricted API calls for this App/WABA. Please check: 1) Meta Developers dashboard for 'Data Use Checkup' or App Alerts, 2) Meta Business Settings > System Users > Assign Assets (WhatsApp Account '{$accountName}' & App with Full Control), 3) WhatsApp Manager > Account Quality for restrictions or billing issues.";
            }

            return ['success' => false, 'count' => 0, 'error' => $userMessage];
        }

        $metaTemplates = $response->json('data', []);
        $syncedCount = 0;

        foreach ($metaTemplates as $tmpl) {
            $name = $tmpl['name'] ?? null;
            if (!$name) continue;

            $catRaw = strtolower($tmpl['category'] ?? 'marketing');
            $category = in_array($catRaw, ['marketing', 'utility', 'authentication']) ? $catRaw : 'marketing';

            $statusRaw = strtoupper($tmpl['status'] ?? 'PENDING');
            $isApproved = in_array($statusRaw, ['APPROVED', 'ACTIVE', 'REINSTATED']);
            $isRejected = in_array($statusRaw, ['REJECTED', 'FAILED']);
            $status = $isApproved ? 'approved' : ($isRejected ? 'rejected' : 'pending');

            $headerType = 'none';
            $headerContent = null;
            $bodyText = '';
            $footerText = null;
            $buttons = [];
            $variables = [];

            foreach ($tmpl['components'] ?? [] as $comp) {
                $type = strtoupper($comp['type'] ?? '');
                if ($type === 'HEADER') {
                    $headerType = strtolower($comp['format'] ?? 'text');
                    if ($headerType === 'text') {
                        $headerContent = $comp['text'] ?? null;
                    } else {
                        $example = $comp['example'] ?? [];
                        $fromExample = $example['header_url'][0]
                            ?? $example['header_handle'][0]
                            ?? null;

                        $existing = Template::withoutGlobalScopes()
                            ->where('tenant_id', $tenantId)
                            ->where('name', $name)
                            ->first();

                        if ($existing && $existing->header_content && !str_starts_with($existing->header_content, '4::')) {
                            $headerContent = $existing->header_content;
                        } elseif ($fromExample && (filter_var($fromExample, FILTER_VALIDATE_URL) || str_starts_with($fromExample, '/storage/') || str_starts_with($fromExample, 'storage/'))) {
                            $headerContent = $fromExample;
                        } else {
                            $headerContent = null;
                        }
                    }
                } elseif ($type === 'BODY') {
                    $bodyText = $comp['text'] ?? '';
                    preg_match_all('/\{\{(\d+)\}\}/', $bodyText, $matches);
                    if (!empty($matches[0])) {
                        $variables = array_values(array_unique($matches[0]));
                    }
                } elseif ($type === 'FOOTER') {
                    $footerText = $comp['text'] ?? null;
                } elseif ($type === 'BUTTONS') {
                    $buttons = $comp['buttons'] ?? [];
                }
            }

            $existing = Template::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where('name', $name)
                ->first();

            if (!$existing) {
                Template::withoutGlobalScopes()->create([
                    'tenant_id'        => $tenantId,
                    'name'             => $name,
                    'waba_id'          => $waba?->id ?? 1,
                    'language'         => $tmpl['language'] ?? 'en_US',
                    'category'         => $category,
                    'status'           => $status,
                    'header_type'      => in_array($headerType, ['none', 'text', 'image', 'video', 'document']) ? $headerType : 'none',
                    'header_content'   => $headerContent,
                    'body_text'        => $bodyText ?: "Template {$name}",
                    'footer_text'      => $footerText,
                    'buttons'          => $buttons,
                    'variables'        => $variables,
                    'meta_template_id' => $tmpl['id'] ?? null,
                    'meta_status'      => $isApproved ? 'APPROVED' : ($isRejected ? 'REJECTED' : 'PENDING'),
                ]);
            } else {
                // Existing template: NEVER overwrite user's custom body_text, buttons, or header image!
                $updateFields = [
                    'waba_id'          => $waba?->id ?? $existing->waba_id,
                    'meta_template_id' => $tmpl['id'] ?? $existing->meta_template_id,
                ];
                if ($isApproved) {
                    $updateFields['status'] = 'approved';
                    $updateFields['meta_status'] = 'APPROVED';
                } elseif ($isRejected) {
                    $updateFields['status'] = 'rejected';
                    $updateFields['meta_status'] = 'REJECTED';
                }
                if (empty($existing->header_content) && !empty($headerContent)) {
                    $updateFields['header_content'] = $headerContent;
                    $updateFields['header_type'] = $headerType;
                }
                if (empty($existing->body_text) && !empty($bodyText)) {
                    $updateFields['body_text'] = $bodyText;
                }
                $existing->update($updateFields);
            }
            $syncedCount++;
        }

        return ['success' => true, 'count' => $syncedCount, 'error' => null];
    }

    /**
     * Submit template to Meta Graph API directly
     */
    protected function submitDirectlyToMeta(Template $template, ?WABA $waba, array $samples = []): array
    {
        if (!$waba) {
            return ['success' => false, 'error' => 'Please connect your Meta WhatsApp Business Account in Settings first.'];
        }

        $token = $this->resolveWabaToken($waba);
        $wabaId = $waba->waba_id;
        $apiVersion = config('whatsapp.api_version', 'v20.0') ?: 'v20.0';
        $graphUrl = rtrim(config('whatsapp.graph_url', 'https://graph.facebook.com'), '/');

        if (empty($token) || empty($wabaId)) {
            return ['success' => false, 'error' => 'WhatsApp Cloud API token or WABA ID not configured.'];
        }

        // Build Meta Components
        $components = $this->buildTemplateComponents($template, $token, $graphUrl, $apiVersion, $samples);

        $payload = [
            'name'       => $template->name,
            'language'   => $template->language ?: 'en_US',
            'category'   => strtoupper($template->category ?: 'MARKETING'),
            'components' => $components,
        ];

        $response = Http::withToken($token)
            ->post("{$graphUrl}/{$apiVersion}/{$wabaId}/message_templates", $payload);

        if ($response->successful()) {
            $json = $response->json();
            $metaStatus = strtoupper($json['status'] ?? 'PENDING');
            $status = in_array($metaStatus, ['APPROVED', 'ACTIVE', 'REINSTATED']) ? 'approved' : strtolower($metaStatus);
            return [
                'success'          => true,
                'meta_template_id' => $json['id'] ?? null,
                'status'           => $status,
                'meta_status'      => $metaStatus,
            ];
        }

        $err = $response->json('error.error_user_msg') 
            ?? $response->json('error.message') 
            ?? $response->body();
        return [
            'success' => false,
            'error'   => $err,
        ];
    }

    /**
     * Update components of an existing template directly on Meta Cloud API
     */
    protected function updateTemplateOnMeta(Template $template, WABA $waba, array $samples = []): array
    {
        $token = $this->resolveWabaToken($waba);
        $apiVersion = config('whatsapp.api_version', 'v20.0') ?: 'v20.0';
        $graphUrl = rtrim(config('whatsapp.graph_url', 'https://graph.facebook.com'), '/');

        if (empty($token) || empty($template->meta_template_id)) {
            return ['success' => false, 'error' => 'No Meta template ID or token.'];
        }

        $components = $this->buildTemplateComponents($template, $token, $graphUrl, $apiVersion, $samples);

        $response = Http::withToken($token)
            ->post("{$graphUrl}/{$apiVersion}/{$template->meta_template_id}", [
                'components' => $components,
            ]);

        if ($response->successful()) {
            $json = $response->json();
            return [
                'success' => true,
                'data'    => $json,
            ];
        }

        $err = $response->json('error.error_user_msg') 
            ?? $response->json('error.message') 
            ?? $response->body();

        Log::warning("Meta Template Update Error for {$template->meta_template_id}: " . $err);

        return [
            'success' => false,
            'error'   => $err,
        ];
    }

    /**
     * Helper to build Meta Graph API components structure
     */
    protected function buildTemplateComponents(Template $template, string $token, string $graphUrl, string $apiVersion, array $samples = []): array
    {
        $components = [];

        // Header
        if ($template->header_type && $template->header_type !== 'none') {
            $header = [
                'type'   => 'HEADER',
                'format' => strtoupper($template->header_type),
            ];
            if (strtolower($template->header_type) === 'text' && !empty($template->header_content)) {
                $header['text'] = $template->header_content;
            } elseif (in_array(strtolower($template->header_type), ['image', 'video', 'document']) && !empty($template->header_content)) {
                $handle = $this->uploadMediaToMeta($template->header_content, $token, $graphUrl, $apiVersion);
                if ($handle) {
                    $header['example'] = [
                        'header_handle' => [$handle]
                    ];
                } else {
                    $header['example'] = [
                        'header_url' => [$template->header_content]
                    ];
                }
            }
            $components[] = $header;
        }

        // Body
        $body = [
            'type' => 'BODY',
            'text' => $template->body_text,
        ];
        if (!empty($template->variables)) {
            $examples = [];
            foreach ($template->variables as $idx => $v) {
                $cleanIdx = trim((string)$v, '{}');
                $sampleVal = $samples[$cleanIdx] ?? $samples[(string)($idx + 1)] ?? null;
                $examples[] = (!empty($sampleVal) && is_string($sampleVal)) ? $sampleVal : ('Example ' . ($idx + 1));
            }
            $body['example'] = [
                'body_text' => [$examples],
            ];
        }
        $components[] = $body;

        // Footer
        if (!empty($template->footer_text)) {
            $components[] = [
                'type' => 'FOOTER',
                'text' => $template->footer_text,
            ];
        }

        // Buttons
        if (!empty($template->buttons)) {
            $buttonsList = [];
            foreach ($template->buttons as $btn) {
                $type = strtoupper($btn['type'] ?? 'QUICK_REPLY');
                $btnData = [
                    'type' => $type,
                    'text' => $btn['text'] ?? 'Action',
                ];
                if ($type === 'URL' && !empty($btn['url'])) {
                    $rawUrl = trim($btn['url']);
                    if (preg_match('/(wa\.me|whatsapp\.com|api\.whatsapp\.com|chat\.whatsapp\.com)/i', $rawUrl)) {
                        $safeCode = rtrim(strtr(base64_encode($rawUrl), '+/', '-_'), '=');
                        $btnData['url'] = url("/l/{$safeCode}");
                    } else {
                        $btnData['url'] = $rawUrl;
                    }
                }
                if ($type === 'PHONE_NUMBER' && !empty($btn['phone_number'])) {
                    $formattedPhone = $this->formatPhoneNumberE164($btn['phone_number']);
                    if (!empty($formattedPhone)) {
                        $btnData['phone_number'] = $formattedPhone;
                    }
                }
                $buttonsList[] = $btnData;
            }
            if (!empty($buttonsList)) {
                $components[] = [
                    'type'    => 'BUTTONS',
                    'buttons' => $buttonsList,
                ];
            }
        }

        return $components;
    }

    protected function uploadMediaToMeta(string $url, string $token, string $graphUrl, string $apiVersion): ?string
    {
        try {
            $contents = null;
            $mime = null;

            // 1. Check local storage disk to prevent self-referential network deadlocks
            $storagePrefix = '/storage/';
            if (str_contains($url, $storagePrefix)) {
                $relativePath = substr($url, strpos($url, $storagePrefix) + strlen($storagePrefix));
                if (Storage::disk('public')->exists($relativePath)) {
                    $contents = Storage::disk('public')->get($relativePath);
                    $mime = Storage::disk('public')->mimeType($relativePath);
                } elseif (file_exists(public_path('storage/' . $relativePath))) {
                    $contents = file_get_contents(public_path('storage/' . $relativePath));
                    $mime = mime_content_type(public_path('storage/' . $relativePath));
                }
            }

            // 2. Fallback to HTTP GET if not available locally or external URL
            if (empty($contents)) {
                $response = Http::timeout(15)->withoutVerifying()->get($url);
                if ($response->successful()) {
                    $contents = $response->body();
                    $mime = $response->header('Content-Type');
                }
            }

            if (empty($contents)) {
                Log::warning('Meta Media Upload: Unable to load file content', ['url' => $url]);
                return null;
            }

            $length = strlen($contents);
            $mime = $mime ?: 'image/jpeg';

            // Step 1: Initialize Resumable Upload Session
            $appId = config('whatsapp.app_id');
            $uploadEndpoint = !empty($appId) ? "{$graphUrl}/{$apiVersion}/{$appId}/uploads" : "{$graphUrl}/{$apiVersion}/app/uploads";

            $initRes = Http::withToken($token)
                ->post($uploadEndpoint, [
                    'file_length' => $length,
                    'file_type'   => $mime,
                ]);

            if (!$initRes->successful() && !empty($appId)) {
                $initRes = Http::withToken($token)->post("{$graphUrl}/{$apiVersion}/app/uploads", [
                    'file_length' => $length,
                    'file_type'   => $mime,
                ]);
            }

            if (!$initRes->successful()) {
                Log::warning('Meta Resumable Upload Init Failed', [
                    'status' => $initRes->status(),
                    'error'  => $initRes->json(),
                ]);
                return null;
            }

            $sessionId = $initRes->json('id');
            if (!$sessionId) return null;

            // Step 2: Upload Binary Data
            $uploadRes = Http::withToken($token)
                ->withHeaders([
                    'file_offset'  => 0,
                    'Content-Type' => 'application/octet-stream',
                ])
                ->withBody($contents, 'application/octet-stream')
                ->post("{$graphUrl}/{$apiVersion}/{$sessionId}");

            if (!$uploadRes->successful()) {
                Log::warning('Meta Resumable Upload Data Failed', [
                    'status' => $uploadRes->status(),
                    'error'  => $uploadRes->json(),
                ]);
                return null;
            }

            return $uploadRes->json('h'); // Returns the handle
        } catch (\Throwable $e) {
            Log::warning('Meta Media Upload Exception', ['error' => $e->getMessage()]);
            return null;
        }
    }

    protected function resolveTenantId(Request $request): int
    {
        $user = $request->user()
            ?? auth('sanctum')->user()
            ?? auth('web')->user()
            ?? auth()->user();

        if ($user && $user->tenant_id) {
            return (int) $user->tenant_id;
        }

        return (int) (\App\Models\Tenant::first()?->id ?? 1);
    }

    protected function resolveWabaToken(?WABA $waba): ?string
    {
        if ($waba && !empty($waba->token_encrypted)) {
            $raw = $waba->token_encrypted;
            if (str_starts_with($raw, 'EAA')) {
                return $raw;
            }
            try {
                $decrypted = Crypt::decryptString($raw);
                if (!empty($decrypted)) {
                    return $decrypted;
                }
            } catch (\Throwable $e) {
                // If decryption failed (e.g. key rotation or plaintext), check if valid format
                if (str_starts_with($raw, 'EAA')) {
                    return $raw;
                }
            }
        }

        $sys = config('whatsapp.system_user_token') ?: env('WHATSAPP_SYSTEM_USER_TOKEN');
        if (!empty($sys)) {
            return (string) $sys;
        }

        return null;
    }

    /**
     * Format phone number strictly to E.164 specification (+<country_code><number>)
     * Required by Meta Graph API: Param components[x]['buttons'][y]['phone_number']
     */
    protected function formatPhoneNumberE164(?string $phone): string
    {
        if (empty($phone)) {
            return '';
        }
        $raw = trim($phone);
        $digits = preg_replace('/[^0-9]/', '', $raw);
        if (empty($digits)) {
            return '';
        }

        // If user already included +, preserve it with the cleaned digits
        if (str_starts_with($raw, '+')) {
            return '+' . $digits;
        }

        // If prefixed with international dialling 00
        if (str_starts_with($digits, '00')) {
            return '+' . substr($digits, 2);
        }

        // Standard 10-digit Indian mobile number
        if (strlen($digits) === 10) {
            return '+91' . $digits;
        }

        // 11-digit starting with 0 (Indian local trunk prefix)
        if (strlen($digits) === 11 && str_starts_with($digits, '0')) {
            return '+91' . substr($digits, 1);
        }

        // 12-digit starting with 91
        if (strlen($digits) === 12 && str_starts_with($digits, '91')) {
            return '+' . $digits;
        }

        // Default: prepend +
        return '+' . $digits;
    }

    /**
     * Sanitize and normalize template buttons array
     */
    protected function sanitizeButtons(array $buttons): array
    {
        $cleaned = [];
        foreach ($buttons as $btn) {
            if (!is_array($btn)) continue;
            $type = strtoupper($btn['type'] ?? 'QUICK_REPLY');
            $item = [
                'type' => $type,
                'text' => trim($btn['text'] ?? 'Action'),
            ];
            if ($type === 'URL' && !empty($btn['url'])) {
                $item['url'] = trim($btn['url']);
            }
            if ($type === 'PHONE_NUMBER' && !empty($btn['phone_number'])) {
                $formatted = $this->formatPhoneNumberE164($btn['phone_number']);
                if (!empty($formatted)) {
                    $item['phone_number'] = $formatted;
                }
            }
            $cleaned[] = $item;
        }
        return $cleaned;
    }
}

