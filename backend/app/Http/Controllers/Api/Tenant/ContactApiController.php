<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ContactApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId();

        $query = Contact::where('tenant_id', $tenantId);

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        if ($request->filled('tags')) {
            $tags = (array) $request->input('tags');
            foreach ($tags as $tag) {
                $query->whereJsonContains('tags', $tag);
            }
        }

        $contacts = $query->orderByDesc('last_message_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => $contacts->items(),
            'meta' => [
                'current_page' => $contacts->currentPage(),
                'last_page' => $contacts->lastPage(),
                'per_page' => $contacts->perPage(),
                'total' => $contacts->total(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'required|string|max:20',
            'email' => 'nullable|email|max:255',
            'tags' => 'nullable|array',
            'tags.*' => 'string',
            'custom_fields' => 'nullable|array',
        ]);

        $tenantId = $this->tenantId();

        $contact = Contact::updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'phone' => $validated['phone'],
            ],
            [
                'name' => $validated['name'],
                'email' => $validated['email'] ?? null,
                'tags' => $validated['tags'] ?? [],
                'custom_fields' => $validated['custom_fields'] ?? [],
                'source' => 'api',
            ]
        );

        return response()->json(['data' => $contact], 201);
    }

    public function import(Request $request): JsonResponse
    {
        $request->validate([
            'rows' => 'required|array|min:1|max:10000',
            'rows.*.name' => 'required|string|max:255',
            'rows.*.phone' => 'required|string|max:20',
            'rows.*.email' => 'nullable|email|max:255',
            'rows.*.tags' => 'nullable|array',
            'rows.*.custom_fields' => 'nullable|array',
        ]);

        $tenantId = $this->tenantId();
        $rows = $request->input('rows');
        $imported = 0;
        $updated = 0;

        DB::transaction(function () use ($rows, $tenantId, &$imported, &$updated) {
            foreach ($rows as $row) {
                $existing = Contact::where('tenant_id', $tenantId)
                    ->where('phone', $row['phone'])
                    ->first();

                if ($existing) {
                    $existing->update([
                        'name' => $row['name'],
                        'email' => $row['email'] ?? $existing->email,
                        'tags' => $row['tags'] ?? $existing->tags,
                        'custom_fields' => $row['custom_fields'] ?? $existing->custom_fields,
                    ]);
                    $updated++;
                } else {
                    Contact::create([
                        'tenant_id' => $tenantId,
                        'name' => $row['name'],
                        'phone' => $row['phone'],
                        'email' => $row['email'] ?? null,
                        'tags' => $row['tags'] ?? [],
                        'custom_fields' => $row['custom_fields'] ?? [],
                        'source' => 'import',
                    ]);
                    $imported++;
                }
            }
        });

        return response()->json([
            'message' => 'Import completed.',
            'imported' => $imported,
            'updated' => $updated,
            'total' => count($rows),
        ]);
    }

    public function tenantId(?\Illuminate\Http\Request $request = null): int
    {
        return parent::tenantId($request);
    }
}
