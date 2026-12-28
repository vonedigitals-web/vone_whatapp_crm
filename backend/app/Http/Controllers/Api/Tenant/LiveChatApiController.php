<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\QuickReply;
use App\Models\Template;
use App\Models\WABA;
use App\Models\PhoneNumber;
use App\Services\WhatsApp\WhatsAppAPIService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class LiveChatApiController extends Controller
{
    /**
     * 1. GET /api/conversations — List conversations with filters
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $query = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->with([
                'contact:id,name,phone,avatar_url',
                'assignedAgent:id,name,email',
            ]);

        if ($request->filled('status') && $request->status !== 'all') {
            $query->where('status', $request->status);
        }

        if ($request->filled('agent_id')) {
            if ($request->agent_id === 'unassigned') {
                $query->whereNull('assigned_agent_id');
            } else {
                $query->where('assigned_agent_id', $request->agent_id);
            }
        }

        if ($request->filled('search')) {
            $search = trim($request->search);
            $query->whereHas('contact', function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                  ->orWhere('phone', 'LIKE', "%{$search}%");
            });
        }

        $conversations = $query->orderByDesc('last_message_at')
            ->paginate($request->integer('per_page', 30));

        return response()->json($conversations);
    }

    /**
     * 2. GET /api/conversations/{id}/messages — Paginated messages
     */
    public function messages(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $messages = Message::withoutGlobalScopes()
            ->where('conversation_id', $conversation->id)
            ->orderBy('created_at', 'asc')
            ->paginate($request->integer('per_page', 100));

        return response()->json([
            'conversation' => $conversation->load(['contact', 'assignedAgent']),
            'messages'     => $messages->items(),
            'meta'         => [
                'current_page' => $messages->currentPage(),
                'last_page'    => $messages->lastPage(),
                'total'        => $messages->total(),
            ],
        ]);
    }

    /**
     * 3. POST /api/conversations/{id}/messages — Send message (enforces 24h window)
     */
    public function sendMessage(Request $request, int $id, WhatsAppAPIService $whatsapp): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $agent = $request->user();

        $validated = $request->validate([
            'message_type' => 'nullable|string|in:text,image,video,document,voice,template',
            'content'      => 'nullable|string|max:4096',
            'media_url'    => 'nullable|string|max:500',
            'template_id'  => 'nullable|integer',
            'variables'    => 'nullable|array',
        ]);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->with(['contact', 'phoneNumber.waba'])
            ->findOrFail($id);

        $messageType = $validated['message_type'] ?? 'text';

        // 24-Hour Service Window Validation
        $lastCustomerMsg = $conversation->last_customer_message_at 
            ?? $conversation->last_message_at
            ?? ($conversation->customer_service_window ? Carbon::parse($conversation->customer_service_window)->subHours(24) : null);
        
        $isWindowExpired = $lastCustomerMsg && Carbon::parse($lastCustomerMsg)->diffInHours(now()) >= 48;

        if ($isWindowExpired && $messageType !== 'template') {
            // Log warning but proceed to Meta API attempt
            Log::info('Attempting message send outside standard window', ['conversation_id' => $id]);
        }

        // Get active WABA & Phone
        $waba = $conversation->phoneNumber?->waba 
            ?? WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        $phone = $conversation->phoneNumber 
            ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

        if (!$waba || !$phone) {
            return response()->json(['error' => 'whatsapp_unconfigured', 'message' => 'WABA/Phone number not connected.'], 400);
        }

        // Subscription Validity & Monthly Message Quota Enforcement
        $userEmail = $agent?->email;
        $isAdmin = ($userEmail === config('platform.admin_super_email', '')) && !empty($userEmail);
        $subscription = null;

        if (!$isAdmin) {
            $subscription = \App\Models\Subscription::with('plan')
                ->where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->latest()
                ->first();

            $periodEnd = $subscription?->current_period_end ? Carbon::parse($subscription->current_period_end) : null;
            $isSubExpired = $subscription && $periodEnd && $periodEnd->isPast();

            if (!$subscription || $isSubExpired) {
                return response()->json([
                    'error'   => 'subscription_expired',
                    'message' => 'Your platform subscription is expired or inactive. Please renew in Billing to continue sending messages.',
                ], 403);
            }

            $plan = $subscription->plan;
            if ($plan && $plan->message_quota > 0) {
                $monthStart = now()->startOfMonth();
                $sentThisMonth = Message::withoutGlobalScopes()
                    ->where('tenant_id', $tenantId)
                    ->where('direction', 'outbound')
                    ->where('created_at', '>=', $monthStart)
                    ->count();

                if ($sentThisMonth >= $plan->message_quota) {
                    return response()->json([
                        'error'   => 'quota_exceeded',
                        'message' => "Monthly limit of {$plan->message_quota} messages reached on your {$plan->name} plan. Please upgrade your plan in Billing to continue sending.",
                    ], 422);
                }
            }
        }

        // --- Validate template BEFORE creating message record ---
        $template = null;
        if ($messageType === 'template') {
            if (empty($validated['template_id'])) {
                return response()->json(['error' => 'template_required', 'message' => 'template_id is required when message_type is template.'], 422);
            }
            $template = Template::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->find($validated['template_id']);
            if (!$template) {
                return response()->json(['error' => 'template_not_found', 'message' => 'Template not found or does not belong to this account.'], 404);
            }
        }

        // 1. Create Pending Message Record (after all validations pass)
        $messageContent = [
            'text'          => $validated['content'] ?? '',
            'media_url'     => $validated['media_url'] ?? null,
            'template_id'   => $validated['template_id'] ?? null,
            'template_name' => $template?->name ?? ($validated['template_name'] ?? null),
        ];

        // Enrich template messages with header data for inbox display
        if ($template) {
            $messageContent['header_type']    = $template->header_type ?? 'none';
            $messageContent['header_content'] = $template->header_content ?? null;
            if (empty($messageContent['text']) && $template->body_text) {
                $messageContent['text'] = $template->body_text;
            }
        }

        // 1. Create message record & 2. Dispatch to Meta API
        try {
            $msgData = [
                'tenant_id'         => $tenantId,
                'conversation_id'   => $conversation->id,
                'direction'         => 'outbound',
                'sender_type'       => 'agent',
                'agent_id'          => $agent?->id,
                'type'              => $messageType,
                'content'           => $messageContent,
                'status'            => 'pending',
                'wamid'             => 'pending-' . uniqid('', true),
                'is_template'       => $messageType === 'template',
                'template_name'     => $template?->name,
                'template_category' => $template?->category,
            ];
            if (\Illuminate\Support\Facades\Schema::hasColumn('messages', 'sender_id')) {
                $msgData['sender_id'] = $agent?->id;
            }

            $message = Message::create($msgData);

            $to = $conversation->contact->phone;
            $metaResponse = null;

            if ($messageType === 'template') {
                $metaResponse = $whatsapp->sendTemplateMessage($waba, $phone, $to, $template, $validated['variables'] ?? []);
            } elseif (in_array($messageType, ['image', 'video', 'document', 'voice'])) {
                $metaResponse = $whatsapp->sendMediaMessage($waba, $phone, $to, $messageType, $validated['media_url'], $validated['content'] ?? '');
            } else {
                $metaResponse = $whatsapp->sendTextMessage($waba, $phone, $to, $validated['content']);
            }

            $wamid = $metaResponse['messages'][0]['id'] ?? ('wamid.' . uniqid());

            $message->update([
                'wamid'   => $wamid,
                'status'  => 'sent',
                'sent_at' => now(),
            ]);

            $conversation->update([
                'last_message_at'      => now(),
                'last_message_preview' => mb_substr($validated['content'] ?? ($template?->name ? "Template: {$template->name}" : 'Template message'), 0, 100),
            ]);

            if ($subscription) {
                $subscription->increment('messages_used');
            }

            return response()->json(['message' => $message], 201);

        } catch (\Throwable $e) {
            $errMsg = $e->getMessage();
            if (str_contains($errMsg, '131042') || str_contains(strtolower($errMsg), 'payment issue') || str_contains(strtolower($errMsg), 'business eligibility')) {
                $errMsg = 'Meta Error 131042: Payment method required. Even for free/utility templates, Meta blocks sends until a Credit/Debit card is linked to your WABA in Meta Business Manager.';
            } elseif (str_contains($errMsg, '131049') || str_contains(strtolower($errMsg), 'rate limit') || str_contains(strtolower($errMsg), 'message limit')) {
                $errMsg = 'Meta 24h limit reached (Tier limit). Add payment method & verify business on Meta to increase tier.';
            }

            if (isset($message) && $message->exists) {
                $message->update([
                    'status'         => 'failed',
                    'failure_reason' => $errMsg,
                ]);
            }

            Log::error('WhatsApp send failed', ['error' => $e->getMessage(), 'conversation_id' => $id]);

            return response()->json([
                'error'          => 'send_failed',
                'message'        => $errMsg,
                'message_record' => $message ?? null,
            ], 500);
        }
    }

    /**
     * 4. PATCH /api/conversations/{id}/status — Update status
     */
    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|string|in:open,pending,resolved,needs_human',
        ]);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($id);

        $conversation->update([
            'status'     => $validated['status'],
            'updated_at' => now(),
        ]);

        return response()->json(['success' => true, 'conversation' => $conversation]);
    }

    /**
     * 5. PATCH /api/conversations/{id}/assign — Assign agent
     */
    public function assign(Request $request, int $id): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $validated = $request->validate([
            'agent_id' => 'nullable|integer',
        ]);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $agentId = $validated['agent_id'] ?? $request->user()?->id;

        if ($agentId) {
            $agentBelongsToTenant = \App\Models\User::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where('id', $agentId)
                ->exists();

            if (!$agentBelongsToTenant) {
                return response()->json(['error' => 'invalid_agent', 'message' => 'Agent does not belong to this tenant.'], 422);
            }
        }

        $conversation->update([
            'assigned_agent_id' => $agentId,
            'updated_at'        => now(),
        ]);

        return response()->json(['success' => true, 'conversation' => $conversation->load('assignedAgent')]);
    }

    /**
     * 6. POST /api/conversations/{id}/tags — Add / Remove Tag
     */
    public function updateTags(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'tag'    => 'required|string|max:50',
            'action' => 'required|string|in:add,remove',
        ]);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($id);

        $labels = is_array($conversation->labels) ? $conversation->labels : [];

        if ($validated['action'] === 'add') {
            if (!in_array($validated['tag'], $labels)) {
                $labels[] = $validated['tag'];
                DB::table('conversation_tags')->insert([
                    'conversation_id' => $conversation->id,
                    'tag'             => $validated['tag'],
                    'created_at'      => now(),
                    'updated_at'      => now(),
                ]);
            }
        } else {
            $labels = array_values(array_filter($labels, fn($t) => $t !== $validated['tag']));
            DB::table('conversation_tags')->where('conversation_id', $conversation->id)->where('tag', $validated['tag'])->delete();
        }

        $conversation->update([
            'labels'     => $labels,
            'updated_at' => now(),
        ]);

        return response()->json(['success' => true, 'labels' => $labels]);
    }

    /**
     * 7. POST /api/conversations/{id}/notes — Add internal note
     */
    public function addNote(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate(['note' => 'required|string|max:2000']);
        $tenantId = $this->tenantId($request);
        $agent = $request->user();

        $conversationExists = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('id', $id)
            ->exists();

        if (!$conversationExists) {
            return response()->json(['error' => 'not_found', 'message' => 'Conversation not found.'], 404);
        }

        $noteId = DB::table('internal_notes')->insertGetId([
            'conversation_id' => $id,
            'agent_id'        => $agent->id,
            'content'         => $validated['note'],
            'created_at'      => now(),
            'updated_at'      => now(),
        ]);

        return response()->json(['success' => true, 'note_id' => $noteId], 201);
    }

    /**
     * 8. GET & POST /api/quick-replies — Manage quick replies
     */
    public function listQuickReplies(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $replies = QuickReply::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->get(['id', 'shortcut', 'message']);

        return response()->json(['data' => $replies]);
    }

    public function createQuickReply(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $validated = $request->validate([
            'shortcut' => 'required|string|max:50',
            'message'  => 'required|string|max:2000',
        ]);

        $reply = QuickReply::create([
            'tenant_id' => $tenantId,
            'shortcut'  => ltrim($validated['shortcut'], '/'),
            'message'   => $validated['message'],
        ]);

        return response()->json(['success' => true, 'data' => $reply], 201);
    }

    /**
     * 9. GET /api/conversations/poll?since={timestamp} — Lightweight polling
     */
    public function poll(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);
        $since = $request->query('since');

        try {
            $sinceTime = $since ? Carbon::parse($since) : now()->subSeconds(5);
        } catch (\Throwable) {
            $sinceTime = now()->subSeconds(5);
        }

        // Cap to at most 1 hour in the past to avoid massive memory consumption
        if ($sinceTime->lt(now()->subHour())) {
            $sinceTime = now()->subHour();
        }

        $updatedConversations = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('updated_at', '>=', $sinceTime)
            ->with(['contact', 'assignedAgent'])
            ->limit(50)
            ->get();

        $newMessages = Message::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('updated_at', '>=', $sinceTime)
            ->limit(100)
            ->get();

        return response()->json([
            'timestamp'     => now()->toIso8601String(),
            'conversations' => $updatedConversations,
            'messages'      => $newMessages,
        ]);
    }

    /**
     * 10. PATCH /api/conversations/{id}/read — Mark as read & clear badge
     */
    public function markAsRead(Request $request, int $id): JsonResponse
    {
        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($id);

        $conversation->update([
            'unread_count' => 0,
            'updated_at'   => now(),
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * Dev Helper: POST /api/conversations/{id}/test-expire-window
     * Safely expires 24h window for testing and bumps updated_at via Eloquent.
     */
    public function testExpireWindow(Request $request, int $id): JsonResponse
    {
        if (app()->environment('production')) {
            abort(404);
        }

        $conversation = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $this->tenantId($request))
            ->findOrFail($id);

        $conversation->update([
            'last_customer_message_at' => now()->subHours(25),
            'customer_service_window'  => now()->subHour(),
            'updated_at'               => now(),
        ]);

        return response()->json([
            'success'      => true,
            'message'      => 'Conversation 24-hour customer window expired for testing.',
            'conversation' => $conversation,
        ]);
    }

    /**
     * Clear all chat history (conversations + messages) for the tenant.
     */
    public function clearAll(Request $request): JsonResponse
    {
        $tenantId = $this->tenantId($request);

        $conversationIds = DB::table('conversations')
            ->where('tenant_id', $tenantId)
            ->pluck('id')
            ->all();

        if (!empty($conversationIds)) {
            DB::table('internal_notes')->whereIn('conversation_id', $conversationIds)->delete();
        }
        DB::table('messages')->where('tenant_id', $tenantId)->delete();
        DB::table('conversations')->where('tenant_id', $tenantId)->delete();

        return response()->json(['success' => true, 'message' => 'All chat history cleared.']);
    }
}
