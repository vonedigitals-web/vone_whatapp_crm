<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Template;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TemplateApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId();

        $query = Template::where('tenant_id', $tenantId)
            ->with('waba:id,waba_id,business_name');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        $templates = $query->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => $templates->items(),
            'meta' => [
                'current_page' => $templates->currentPage(),
                'last_page' => $templates->lastPage(),
                'per_page' => $templates->perPage(),
                'total' => $templates->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'waba_id' => 'required|exists:wabas,id',
            'name' => 'required|string|max:128|regex:/^[a-z0-9_]+$/',
            'language' => 'required|string|max:10',
            'category' => 'required|string|in:authentication,marketing,utility',
            'header_type' => 'nullable|string|in:text,image,video,document,location',
            'header_content' => 'nullable|string|max:60',
            'body_text' => 'required|string|max:1024',
            'footer_text' => 'nullable|string|max:60',
            'buttons' => 'nullable|array|max:10',
            'variables' => 'nullable|array',
        ]);

        $tenantId = $this->tenantId();

        $template = Template::create([
            'tenant_id' => $tenantId,
            'waba_id' => $validated['waba_id'],
            'name' => $validated['name'],
            'language' => $validated['language'],
            'category' => $validated['category'],
            'status' => 'pending',
            'header_type' => $validated['header_type'] ?? null,
            'header_content' => $validated['header_content'] ?? null,
            'body_text' => $validated['body_text'],
            'footer_text' => $validated['footer_text'] ?? null,
            'buttons' => $validated['buttons'] ?? [],
            'variables' => $validated['variables'] ?? [],
        ]);

        return response()->json([
            'message' => 'Template created. Submit via the web portal to send for Meta review.',
            'data' => $template,
        ], 201);
    }

    public function tenantId(?\Illuminate\Http\Request $request = null): int
    {
        return parent::tenantId($request);
    }
}
