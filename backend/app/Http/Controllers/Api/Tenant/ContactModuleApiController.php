<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Message;
use App\Models\Segment;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;

class ContactModuleApiController extends Controller
{
    /**
     * Helper to normalize any phone number into clean E.164 format (+919876543210)
     */
    protected function normalizePhone(string $phone): string
    {
        $clean = preg_replace('/[^0-9]/', '', $phone);
        $defaultCode = config('platform.default_country_code', '91');
        // If 11 digits starting with 0 (e.g. 06301400137), strip 0 and add default country code
        if (strlen($clean) === 11 && str_starts_with($clean, '0')) {
            $clean = $defaultCode . substr($clean, 1);
        } elseif (strlen($clean) === 10) {
            $clean = $defaultCode . $clean;
        }
        return '+' . ltrim($clean, '+');
    }

    /**
     * 1. GET /api/contacts — Paginated list with filters
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $query = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->whereNull('deleted_at');

        if ($request->filled('search')) {
            $s = trim($request->search);
            $query->where(function ($q) use ($s) {
                $q->where('name', 'LIKE', "%{$s}%")
                  ->orWhere('phone', 'LIKE', "%{$s}%")
                  ->orWhere('email', 'LIKE', "%{$s}%");
            });
        }

        if ($request->filled('tag_id')) {
            $tagId = $request->tag_id;
            $query->whereExists(function ($sub) use ($tagId) {
                $sub->select(DB::raw(1))
                    ->from('contact_tags')
                    ->whereColumn('contact_tags.contact_id', 'contacts.id')
                    ->where('contact_tags.tag_id', $tagId);
            });
        }

        if ($request->filled('opted_out')) {
            $isOptedOut = filter_var($request->opted_out, FILTER_VALIDATE_BOOLEAN);
            $query->where('is_opted_out', $isOptedOut);
        }

        if ($request->filled('segment_id')) {
            $segment = DB::table('segments')
                ->where('tenant_id', $tenantId)
                ->where('id', $request->segment_id)
                ->first();

            if ($segment) {
                $rules = is_string($segment->rules) ? json_decode($segment->rules, true) : $segment->rules;
                $this->applySegmentRules($query, $rules ?? []);
            }
        }

        $contacts = $query->orderByDesc('id')
            ->paginate($request->integer('per_page', 25));

        // Attach tags & custom field values
        $contactIds = collect($contacts->items())->pluck('id')->all();
        $tagsByContact = DB::table('contact_tags')
            ->join('tags', 'tags.id', '=', 'contact_tags.tag_id')
            ->whereIn('contact_tags.contact_id', $contactIds)
            ->select('contact_tags.contact_id', 'tags.id as tag_id', 'tags.name', 'tags.color')
            ->get()
            ->groupBy('contact_id');

        $items = collect($contacts->items())->map(function ($c) use ($tagsByContact) {
            $c->tags = $tagsByContact->get($c->id, collect())->values();
            return $c;
        });

        return response()->json([
            'data' => $items,
            'meta' => [
                'current_page' => $contacts->currentPage(),
                'last_page'    => $contacts->lastPage(),
                'total'        => $contacts->total(),
                'per_page'     => $contacts->perPage(),
            ],
        ]);
    }

    /**
     * 2. GET /api/contacts/{id} — Single contact with custom fields and tags
     */
    public function show(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $contact = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->whereNull('deleted_at')
            ->findOrFail($id);

        $tags = DB::table('contact_tags')
            ->join('tags', 'tags.id', '=', 'contact_tags.tag_id')
            ->where('contact_tags.contact_id', $id)
            ->select('tags.id', 'tags.name', 'tags.color')
            ->get();

        $customFields = DB::table('contact_custom_fields')
            ->where('tenant_id', $tenantId)
            ->leftJoin('contact_custom_field_values', function ($join) use ($id) {
                $join->on('contact_custom_field_values.field_id', '=', 'contact_custom_fields.id')
                     ->where('contact_custom_field_values.contact_id', '=', $id);
            })
            ->select('contact_custom_fields.*', 'contact_custom_field_values.value')
            ->get();

        return response()->json([
            'contact'       => $contact,
            'tags'          => $tags,
            'custom_fields' => $customFields,
        ]);
    }

    /**
     * 3. POST /api/contacts — Create contact
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'name'          => 'nullable|string|max:150',
            'phone'         => 'required|string|max:30',
            'email'         => 'nullable|email|max:150',
            'source'        => 'nullable|string|max:50',
            'custom_fields' => 'nullable|array',
            'tag_ids'       => 'nullable|array',
        ]);

        $e164Phone = $this->normalizePhone($validated['phone']);

        // Check if contact already exists (active or soft-deleted)
        $existing = Contact::withoutGlobalScopes()->withTrashed()
            ->where('tenant_id', $tenantId)
            ->where('phone', $e164Phone)
            ->first();

        if ($existing) {
            if ($existing->trashed()) {
                $existing->restore();
            }
            $existing->update(array_filter([
                'name'   => $validated['name'] ?? null,
                'email'  => $validated['email'] ?? null,
                'source' => $validated['source'] ?? 'manual',
            ]));

            // Save tags
            if (!empty($validated['tag_ids'])) {
                foreach ($validated['tag_ids'] as $tagId) {
                    DB::table('contact_tags')->insertOrIgnore([
                        'contact_id' => $existing->id,
                        'tag_id'     => $tagId,
                    ]);
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Contact already existed and has been updated.',
                'contact' => $existing,
            ], 200);
        }

        try {
            $contact = Contact::create([
                'tenant_id' => $tenantId,
                'name'      => $validated['name'] ?? null,
                'phone'     => $e164Phone,
                'email'     => $validated['email'] ?? null,
                'source'    => $validated['source'] ?? 'manual',
            ]);
        } catch (\Throwable $e) {
            // Fallback for race-condition duplicate
            $existing = Contact::withoutGlobalScopes()->withTrashed()
                ->where('tenant_id', $tenantId)
                ->where('phone', $e164Phone)
                ->first();

            if ($existing) {
                if ($existing->trashed()) {
                    $existing->restore();
                }
                $existing->update(array_filter([
                    'name'  => $validated['name'] ?? null,
                    'email' => $validated['email'] ?? null,
                ]));
                return response()->json([
                    'success' => true,
                    'message' => 'Contact already existed and has been updated.',
                    'contact' => $existing,
                ], 200);
            }

            Log::error('Failed to create contact', ['error' => $e->getMessage(), 'phone' => $e164Phone]);
            return response()->json([
                'error'   => 'create_failed',
                'message' => 'Failed to create contact: ' . $e->getMessage(),
            ], 422);
        }

        // Save tags
        if (!empty($validated['tag_ids'])) {
            foreach ($validated['tag_ids'] as $tagId) {
                DB::table('contact_tags')->insertOrIgnore([
                    'contact_id' => $contact->id,
                    'tag_id'     => $tagId,
                ]);
            }
        }

        // Save custom field values
        if (!empty($validated['custom_fields'])) {
            foreach ($validated['custom_fields'] as $fieldKey => $val) {
                $field = DB::table('contact_custom_fields')
                    ->where('tenant_id', $tenantId)
                    ->where('field_key', $fieldKey)
                    ->first();

                if ($field && $val !== null) {
                    DB::table('contact_custom_field_values')->updateOrInsert(
                        ['contact_id' => $contact->id, 'field_id' => $field->id],
                        ['value' => (string)$val, 'updated_at' => now()]
                    );
                }
            }
        }

        return response()->json(['success' => true, 'contact' => $contact], 201);
    }

    /**
     * 3.1 POST /api/contacts/import — High-performance bulk import contacts
     */
    public function import(Request $request): JsonResponse
    {
        @ini_set('max_execution_time', '300');
        @set_time_limit(300);

        $tenantId = $this->tenantId($request);
        $rawContacts = $request->input('contacts', []);

        if (empty($rawContacts) || !is_array($rawContacts)) {
            return response()->json([
                'error'   => 'invalid_payload',
                'message' => 'No contacts provided in request.',
            ], 422);
        }

        // 1. Prepare normalized items, filter out invalid phones, and deduplicate within this batch
        $prepared = [];
        $seenPhonesInBatch = [];

        foreach ($rawContacts as $row) {
            if (!is_array($row)) continue;

            $phoneInput = $row['phone'] ?? '';
            $e164Phone = $this->normalizePhone((string) $phoneInput);
            if (empty($e164Phone)) continue;

            $name = !empty($row['name']) ? trim(substr((string) $row['name'], 0, 150)) : 'Contact ' . substr($e164Phone, -4);

            $email = null;
            if (!empty($row['email'])) {
                $trimmedEmail = trim(substr((string) $row['email'], 0, 150));
                if (filter_var($trimmedEmail, FILTER_VALIDATE_EMAIL)) {
                    $email = $trimmedEmail;
                }
            }

            // Deduplicate if already encountered in this batch
            if (isset($seenPhonesInBatch[$e164Phone])) {
                $idx = $seenPhonesInBatch[$e164Phone];
                if (empty($prepared[$idx]['email']) && !empty($email)) {
                    $prepared[$idx]['email'] = $email;
                }
                continue;
            }

            $seenPhonesInBatch[$e164Phone] = count($prepared);
            $prepared[] = [
                'name'  => $name,
                'phone' => substr($e164Phone, 0, 20),
                'email' => $email,
            ];
        }

        if (empty($prepared)) {
            return response()->json([
                'success'        => true,
                'message'        => 'No valid phone numbers found to import in this batch.',
                'imported'       => 0,
                'imported_count' => 0,
                'updated'        => 0,
                'skipped_count'  => 0,
                'total'          => 0,
                'total_rows'     => 0,
            ], 200);
        }

        // 2. Fetch existing contacts in bulk using single whereIn query
        $allPhones = array_column($prepared, 'phone');
        $existingMap = Contact::withoutGlobalScopes()->withTrashed()
            ->where('tenant_id', $tenantId)
            ->whereIn('phone', $allPhones)
            ->get()
            ->keyBy('phone');

        $imported = 0;
        $updated = 0;
        $toInsert = [];
        $now = now();

        DB::beginTransaction();
        try {
            foreach ($prepared as $item) {
                $phone = $item['phone'];
                $existing = $existingMap->get($phone);

                if ($existing instanceof Contact) {
                    if ($existing->trashed()) {
                        $existing->restore();
                    }
                    $updates = ['source' => 'csv'];
                    if (!empty($item['name']) && $item['name'] !== $existing->name) {
                        $updates['name'] = $item['name'];
                    }
                    if (!empty($item['email']) && $item['email'] !== $existing->email) {
                        $updates['email'] = $item['email'];
                    }
                    $existing->update($updates);
                    $updated++;
                } else {
                    $toInsert[] = [
                        'tenant_id'   => $tenantId,
                        'name'        => $item['name'],
                        'phone'       => $item['phone'],
                        'email'       => $item['email'],
                        'source'      => 'csv',
                        'created_at'  => $now,
                        'updated_at'  => $now,
                    ];
                    $imported++;
                }
            }

            // Bulk insert new records in chunks of 500
            if (!empty($toInsert)) {
                foreach (array_chunk($toInsert, 500) as $chunk) {
                    Contact::withoutGlobalScopes()->insert($chunk);
                }
            }

            DB::commit();
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Bulk contact import failed', ['error' => $e->getMessage()]);
            return response()->json([
                'error'   => 'import_failed',
                'message' => 'Failed to import contacts: ' . $e->getMessage(),
            ], 500);
        }

        return response()->json([
            'success'        => true,
            'message'        => "Import complete: {$imported} added, {$updated} updated.",
            'imported'       => $imported,
            'imported_count' => $imported,
            'updated'        => $updated,
            'skipped_count'  => $updated,
            'total'          => count($prepared),
            'total_rows'     => count($prepared),
        ], 200);
    }

    /**
     * 4. PATCH /api/contacts/{id} — Update contact + custom fields
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $contact = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->whereNull('deleted_at')
            ->findOrFail($id);

        $validated = $request->validate([
            'name'          => 'nullable|string|max:150',
            'phone'         => 'nullable|string|max:30',
            'email'         => 'nullable|email|max:150',
            'custom_fields' => 'nullable|array',
            'tag_ids'       => 'nullable|array',
        ]);

        if (!empty($validated['phone'])) {
            $e164Phone = $this->normalizePhone($validated['phone']);
            $duplicate = Contact::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where('phone', $e164Phone)
                ->where('id', '!=', $id)
                ->whereNull('deleted_at')
                ->exists();

            if ($duplicate) {
                return response()->json(['error' => 'duplicate_phone', 'message' => 'Phone number belongs to another contact.'], 422);
            }
            $contact->phone = $e164Phone;
        }

        if (array_key_exists('name', $validated)) $contact->name = $validated['name'];
        if (array_key_exists('email', $validated)) $contact->email = $validated['email'];
        $contact->save();

        if (isset($validated['tag_ids'])) {
            $allowedTagIds = DB::table('tags')
                ->where('tenant_id', $tenantId)
                ->whereIn('id', $validated['tag_ids'])
                ->pluck('id')
                ->all();

            DB::table('contact_tags')->where('contact_id', $id)->delete();
            foreach ($allowedTagIds as $tagId) {
                DB::table('contact_tags')->insert([
                    'contact_id' => $id,
                    'tag_id'     => $tagId,
                ]);
            }
        }

        if (!empty($validated['custom_fields'])) {
            foreach ($validated['custom_fields'] as $fieldKey => $val) {
                $field = DB::table('contact_custom_fields')
                    ->where('tenant_id', $tenantId)
                    ->where('field_key', $fieldKey)
                    ->first();

                if ($field) {
                    DB::table('contact_custom_field_values')->updateOrInsert(
                        ['contact_id' => $id, 'field_id' => $field->id],
                        ['value' => (string)$val, 'updated_at' => now()]
                    );
                }
            }
        }

        return response()->json(['success' => true, 'contact' => $contact]);
    }

    /**
     * 5. DELETE /api/contacts/{id} — Delete / Soft delete contact
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        try {
            $contact = Contact::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->find($id);

            if (!$contact) {
                return response()->json(['error' => 'not_found', 'message' => 'Contact not found.'], 404);
            }

            // Clean up pivot associations
            DB::table('contact_tags')->where('contact_id', $id)->delete();
            DB::table('contact_custom_field_values')->where('contact_id', $id)->delete();
            if (\Illuminate\Support\Facades\Schema::hasColumn('contacts', 'deleted_at')) {
                $contact->delete(); // Eloquent soft delete if column exists
            } else {
                $contact->forceDelete();
            }

            return response()->json(['success' => true, 'message' => 'Contact removed successfully.']);
        } catch (\Throwable $e) {
            try {
                DB::table('contacts')->where('tenant_id', $tenantId)->where('id', $id)->delete();
                return response()->json(['success' => true, 'message' => 'Contact removed successfully.']);
            } catch (\Throwable $ex) {
                return response()->json(['error' => 'delete_failed', 'message' => $ex->getMessage()], 500);
            }
        }
    }

    /**
     * 6. POST /api/contacts/{id}/opt-out & /opt-in
     */
    public function optOut(Request $request, int $id): JsonResponse
    {
        $contact = Contact::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($id);

        $contact->update([
            'is_opted_out' => true,
            'opted_out_at' => now(),
        ]);

        return response()->json(['success' => true, 'is_opted_out' => true]);
    }

    public function optIn(Request $request, int $id): JsonResponse
    {
        $contact = Contact::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($id);

        $contact->update([
            'is_opted_out' => false,
            'opted_out_at' => null,
        ]);

        return response()->json(['success' => true, 'is_opted_out' => false]);
    }

    /**
     * 7. GET /api/contacts/{id}/timeline — Merged time-ordered activity feed
     */
    public function timeline(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $contact = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $timeline = [];

        // 1. Messages from Inbox
        $messages = DB::table('messages')
            ->join('conversations', 'conversations.id', '=', 'messages.conversation_id')
            ->where('conversations.contact_id', $id)
            ->select('messages.id', 'messages.direction', 'messages.type', 'messages.content', 'messages.status', 'messages.created_at')
            ->get();

        foreach ($messages as $m) {
            $timeline[] = [
                'type'       => 'message',
                'direction'  => $m->direction,
                'status'     => $m->status,
                'data'       => is_string($m->content) ? json_decode($m->content, true) : $m->content,
                'created_at' => $m->created_at,
            ];
        }

        // 2. Internal Notes
        $notes = DB::table('internal_notes')
            ->join('users', 'users.id', '=', 'internal_notes.agent_id')
            ->join('conversations', 'conversations.id', '=', 'internal_notes.conversation_id')
            ->where('conversations.tenant_id', $tenantId)
            ->where('conversations.contact_id', $id)
            ->select('internal_notes.id', 'internal_notes.content as note', 'users.name as agent_name', 'internal_notes.created_at')
            ->get();

        foreach ($notes as $n) {
            $timeline[] = [
                'type'       => 'note',
                'data'       => ['note' => $n->note, 'agent' => $n->agent_name],
                'created_at' => $n->created_at,
            ];
        }

        // Sort descending by timestamp
        usort($timeline, function ($a, $b) {
            return strtotime($b['created_at']) <=> strtotime($a['created_at']);
        });

        return response()->json(['timeline' => $timeline]);
    }

    /**
     * 8. POST /api/contacts/import-file — CSV File Upload with error tolerance
     */
    public function importFile(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        // Support direct JSON array of extracted contacts
        if ($request->has('contacts') && is_array($request->input('contacts'))) {
            $contacts = $request->input('contacts');
            $total = count($contacts);
            $imported = 0;
            $skipped = 0;
            $errors = [];

            foreach ($contacts as $idx => $c) {
                $rowNum = $idx + 1;
                $phoneRaw = $c['phone'] ?? $c['mobile'] ?? null;
                $name = $c['name'] ?? 'WhatsApp Contact';
                $email = $c['email'] ?? null;

                if (empty($phoneRaw)) {
                    $skipped++;
                    $errors[] = ['row' => $rowNum, 'reason' => 'Missing phone number'];
                    continue;
                }

                $e164 = $this->normalizePhone($phoneRaw);
                if (strlen(preg_replace('/[^0-9]/', '', $e164)) < 8) {
                    $skipped++;
                    $errors[] = ['row' => $rowNum, 'reason' => 'Invalid phone number format'];
                    continue;
                }

                $exists = Contact::withoutGlobalScopes()
                    ->where('tenant_id', $tenantId)
                    ->where('phone', $e164)
                    ->whereNull('deleted_at')
                    ->exists();

                if ($exists) {
                    $skipped++;
                    $errors[] = ['row' => $rowNum, 'reason' => "Duplicate phone {$e164} already exists"];
                    continue;
                }

                try {
                    Contact::create([
                        'tenant_id' => $tenantId,
                        'name'      => $name,
                        'phone'     => $e164,
                        'email'     => $email,
                        'source'    => 'csv_import',
                    ]);
                    $imported++;
                } catch (\Throwable $e) {
                    $skipped++;
                    $errors[] = ['row' => $rowNum, 'reason' => $e->getMessage()];
                }
            }

            return response()->json([
                'total_rows'     => $total,
                'imported_count' => $imported,
                'skipped_count'  => $skipped,
                'errors'         => $errors,
            ]);
        }

        $request->validate([
            'file'    => 'required|file|mimes:csv,txt|max:10240',
            'mapping' => 'nullable|string', // JSON of column index to field key
        ]);

        $file = $request->file('file');
        $mapping = $request->filled('mapping') ? json_decode($request->mapping, true) : null;

        $path = $file->getRealPath();
        $handle = fopen($path, 'r');
        $headers = fgetcsv($handle);

        $total = 0;
        $imported = 0;
        $skipped = 0;
        $errors = [];

        while (($row = fgetcsv($handle)) !== false) {
            $total++;
            if (empty(array_filter($row))) {
                continue;
            }

            $rowData = [];
            foreach ($headers as $idx => $header) {
                $key = $mapping[$idx] ?? trim(strtolower($header));
                $rowData[$key] = $row[$idx] ?? null;
            }

            $name = $rowData['name'] ?? null;
            $phoneRaw = $rowData['phone'] ?? $rowData['mobile'] ?? $rowData['whatsapp'] ?? null;
            $email = $rowData['email'] ?? null;

            if (empty($phoneRaw)) {
                $skipped++;
                $errors[] = ['row' => $total, 'reason' => 'Missing phone number'];
                continue;
            }

            $e164 = $this->normalizePhone($phoneRaw);
            if (strlen(preg_replace('/[^0-9]/', '', $e164)) < 8) {
                $skipped++;
                $errors[] = ['row' => $total, 'reason' => 'Invalid phone number format'];
                continue;
            }

            // Check duplicate
            $exists = Contact::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where('phone', $e164)
                ->whereNull('deleted_at')
                ->exists();

            if ($exists) {
                $skipped++;
                $errors[] = ['row' => $total, 'reason' => "Duplicate phone {$e164} already exists"];
                continue;
            }

            try {
                Contact::create([
                    'tenant_id' => $tenantId,
                    'name'      => $name,
                    'phone'     => $e164,
                    'email'     => $email,
                    'source'    => 'csv_import',
                ]);
                $imported++;
            } catch (\Throwable $e) {
                $skipped++;
                $errors[] = ['row' => $total, 'reason' => $e->getMessage()];
            }
        }

        fclose($handle);

        // Save import log
        DB::table('contact_import_logs')->insert([
            'tenant_id'      => $tenantId,
            'file_name'      => $file->getClientOriginalName(),
            'total_rows'     => $total,
            'imported_count' => $imported,
            'skipped_count'  => $skipped,
            'error_log'      => json_encode($errors),
            'imported_by'    => $request->user()?->id,
            'created_at'     => now(),
        ]);

        return response()->json([
            'success'        => true,
            'total_rows'     => $total,
            'imported_count' => $imported,
            'skipped_count'  => $skipped,
            'errors'         => array_slice($errors, 0, 50),
        ]);
    }

    /**
     * 9. GET & POST /api/contacts/custom-fields
     */
    public function listCustomFields(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $fields = DB::table('contact_custom_fields')->where('tenant_id', $tenantId)->get();
        return response()->json(['data' => $fields]);
    }

    public function createCustomField(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $validated = $request->validate([
            'field_key'        => 'required|string|max:50',
            'field_label'      => 'required|string|max:100',
            'field_type'       => 'required|string|in:text,number,date,dropdown',
            'dropdown_options' => 'nullable|array',
        ]);

        $fieldId = DB::table('contact_custom_fields')->insertGetId([
            'tenant_id'        => $tenantId,
            'field_key'        => trim(strtolower($validated['field_key'])),
            'field_label'      => $validated['field_label'],
            'field_type'       => $validated['field_type'],
            'dropdown_options' => isset($validated['dropdown_options']) ? json_encode($validated['dropdown_options']) : null,
            'created_at'       => now(),
        ]);

        return response()->json(['success' => true, 'id' => $fieldId], 201);
    }

    /**
     * 10. GET & POST /api/tags
     */
    public function listTags(Request $request): JsonResponse
    {
        $tags = DB::table('tags')->where('tenant_id', $this->tenantId($request))->get();
        return response()->json(['data' => $tags]);
    }

    public function createTag(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $validated = $request->validate([
            'name'  => 'required|string|max:50',
            'color' => 'nullable|string|max:20',
        ]);

        $tagId = DB::table('tags')->insertGetId([
            'tenant_id'  => $tenantId,
            'name'       => $validated['name'],
            'color'      => $validated['color'] ?? 'blue',
            'created_at' => now(),
        ]);

        return response()->json(['success' => true, 'id' => $tagId, 'name' => $validated['name']], 201);
    }

    /**
     * 11. POST /api/contacts/{id}/tags — Attach / Detach Tag
     */
    public function attachTag(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $contactExists = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->exists();

        if (!$contactExists) {
            return response()->json(['error' => 'not_found', 'message' => 'Contact not found.'], 404);
        }

        $validated = $request->validate([
            'tag_id' => 'required|integer',
            'action' => 'required|string|in:attach,detach',
        ]);

        $tagExists = DB::table('tags')
            ->where('tenant_id', $tenantId)
            ->where('id', $validated['tag_id'])
            ->exists();

        if (!$tagExists) {
            return response()->json(['error' => 'invalid_tag', 'message' => 'Tag not found.'], 404);
        }

        if ($validated['action'] === 'attach') {
            DB::table('contact_tags')->insertOrIgnore([
                'contact_id' => $id,
                'tag_id'     => $validated['tag_id'],
            ]);
        } else {
            DB::table('contact_tags')
                ->where('contact_id', $id)
                ->where('tag_id', $validated['tag_id'])
                ->delete();
        }

        return response()->json(['success' => true]);
    }

    /**
     * 12. GET & POST /api/segments — Create and List Segments
     */
    public function listSegments(Request $request): JsonResponse
    {
        $segments = DB::table('segments')->where('tenant_id', $this->tenantId($request))->get();
        return response()->json(['data' => $segments]);
    }

    public function createSegment(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $validated = $request->validate([
            'name'  => 'required|string|max:100',
            'rules' => 'required|array',
        ]);

        // Calculate count
        $query = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('is_opted_out', false)
            ->whereNull('deleted_at');

        $this->applySegmentRules($query, $validated['rules']);
        $count = $query->count();

        $segmentId = DB::table('segments')->insertGetId([
            'tenant_id'     => $tenantId,
            'name'          => $validated['name'],
            'rules'         => json_encode($validated['rules']),
            'contact_count' => $count,
            'created_at'    => now(),
        ]);

        return response()->json(['success' => true, 'id' => $segmentId, 'contact_count' => $count], 201);
    }

    /**
     * 13. GET /api/segments/{id}/contacts — Resolve Segment into contacts (strictly excludes opted_out)
     */
    public function resolveSegmentContacts(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $segment = DB::table('segments')->where('tenant_id', $tenantId)->where('id', $id)->firstOrFail();
        $rules = json_decode($segment->rules, true) ?? [];

        $query = Contact::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('is_opted_out', false) // Rule 4: Always exclude opted out contacts
            ->whereNull('deleted_at');

        $this->applySegmentRules($query, $rules);

        $contacts = $query->paginate($request->integer('per_page', 50));
        return response()->json($contacts);
    }

    /**
     * 14. GET /api/contacts/duplicates — Find near-duplicates
     */
    public function findDuplicates(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        // Check for contacts sharing identical or similar names
        $duplicates = DB::table('contacts')
            ->where('tenant_id', $tenantId)
            ->whereNull('deleted_at')
            ->whereNotNull('name')
            ->select('name', DB::raw('COUNT(*) as count'), DB::raw('GROUP_CONCAT(phone) as phones'))
            ->groupBy('name')
            ->having('count', '>', 1)
            ->limit(30)
            ->get();

        return response()->json(['duplicates' => $duplicates]);
    }

    /**
     * Helper to apply segment filter rules
     */
    protected function applySegmentRules($query, array $rules): void
    {
        foreach ($rules as $rule) {
            $field = $rule['field'] ?? null;
            $op = $rule['op'] ?? 'equals';
            $val = $rule['value'] ?? null;

            if (!$field) continue;

            if ($field === 'tag') {
                $query->whereExists(function ($sub) use ($val) {
                    $sub->select(DB::raw(1))
                        ->from('contact_tags')
                        ->join('tags', 'tags.id', '=', 'contact_tags.tag_id')
                        ->whereColumn('contact_tags.contact_id', 'contacts.id')
                        ->where('tags.name', $val);
                });
            } elseif ($field === 'last_contacted_at' && $op === 'within_days') {
                $days = (int) $val;
                $query->where('last_contacted_at', '>=', now()->subDays($days));
            } elseif ($field === 'source') {
                $query->where('source', $val);
            }
        }
    }
}
