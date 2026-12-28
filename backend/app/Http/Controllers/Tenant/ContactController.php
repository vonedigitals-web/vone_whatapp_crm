<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Response;

class ContactController extends Controller
{
    public function index(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $query = Contact::withoutGlobalScopes()->where('tenant_id', $tenantId);

        if ($request->filled('search')) {
            $search = trim($request->search);
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('tags') || $request->filled('tag')) {
            $tag = $request->input('tags') ?: $request->input('tag');
            $query->whereJsonContains('tags', $tag);
        }

        if ($request->filled('source')) {
            $query->where('source', $request->source);
        }

        $contacts = $query->withCount('conversations')
            ->orderByDesc('created_at')
            ->paginate($request->get('per_page', 25));

        return response()->json([
            'data' => $contacts->items(),
            'meta' => [
                'current_page' => $contacts->currentPage(),
                'last_page'    => $contacts->lastPage(),
                'per_page'     => $contacts->perPage(),
                'total'        => $contacts->total(),
            ],
        ]);
    }

    public function show(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $contact = Contact::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->withCount(['conversations', 'messages'])
            ->with('conversations:id,contact_id,last_message_preview,last_message_at,status,created_at')
            ->firstOrFail();

        return response()->json(['data' => $contact]);
    }

    public function store(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'name'   => 'required|string|max:255',
            'phone'  => 'required|string|max:20',
            'email'  => 'nullable|email|max:255',
            'tags'   => 'nullable|array',
            'tags.*' => 'string',
            'custom_fields' => 'nullable|array',
        ]);

        $contact = Contact::withoutGlobalScopes()->create([
            ...$validated,
            'tenant_id' => $tenantId,
            'source'    => 'manual',
            'opt_in_status' => 'opted_in',
        ]);

        return response()->json(['data' => $contact], 201);
    }

    public function update(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $contact = Contact::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $validated = $request->validate([
            'name'   => 'sometimes|string|max:255',
            'phone'  => 'sometimes|string|max:20',
            'email'  => 'nullable|email|max:255',
            'tags'   => 'nullable|array',
            'tags.*' => 'string',
            'custom_fields' => 'nullable|array',
        ]);

        $contact->update($validated);

        return response()->json(['data' => $contact]);
    }

    public function destroy(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $contact = Contact::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $contact->delete();

        return response()->json(['message' => 'Contact deleted.']);
    }

    public function import(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $request->validate([
            'contacts'   => 'required|array|min:1',
            'contacts.*.name'  => 'required|string',
            'contacts.*.phone' => 'required|string',
            'contacts.*.email' => 'nullable|email',
            'contacts.*.tags'  => 'nullable|array',
        ]);

        $imported = 0;
        $updated = 0;

        foreach ($request->contacts as $row) {
            $existing = Contact::where('tenant_id', $tenantId)
                ->where('phone', $row['phone'])
                ->first();

            if ($existing) {
                $existing->update([
                    'name'  => $row['name'] ?? $existing->name,
                    'email' => $row['email'] ?? $existing->email,
                    'tags'  => $row['tags'] ?? $existing->tags,
                ]);
                $updated++;
            } else {
                Contact::create([
                    'tenant_id' => $tenantId,
                    'name'      => $row['name'],
                    'phone'     => $row['phone'],
                    'email'     => $row['email'] ?? null,
                    'tags'      => $row['tags'] ?? [],
                    'source'    => 'import',
                ]);
                $imported++;
            }
        }

        return response()->json([
            'message' => "Import complete: {$imported} created, {$updated} updated.",
            'data'    => ['imported' => $imported, 'updated' => $updated],
        ]);
    }

    public function export(Request $request)
    {
        $tenantId = auth('web')->user()->tenant_id;

        $contacts = Contact::where('tenant_id', $tenantId)
            ->select('name', 'phone', 'email', 'tags', 'created_at')
            ->get();

        $csv = "Name,Phone,Email,Tags,Created At\n";

        foreach ($contacts as $contact) {
            $csv .= implode(',', [
                '"' . str_replace('"', '""', $contact->name) . '"',
                '"' . $contact->phone . '"',
                '"' . ($contact->email ?? '') . '"',
                '"' . implode(';', $contact->tags ?? []) . '"',
                '"' . $contact->created_at . '"',
            ]) . "\n";
        }

        return response($csv, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => 'attachment; filename="contacts_export_' . now()->format('Y-m-d') . '.csv"',
        ]);
    }
}
