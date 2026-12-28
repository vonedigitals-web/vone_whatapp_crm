<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Invoice;
use App\Models\Message;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class TenantApiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Tenant::with('subscription.plan')->withCount('users', 'contacts');

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('plan')) {
            $query->whereHas('subscription.plan', fn ($q) => $q->where('slug', $request->input('plan')));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('business_name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $tenants = $query->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 25));

        $items = $tenants->getCollection()->map(function (Tenant $tenant) {
            $plan = $tenant->subscription?->plan;
            $msgs = (int) ($tenant->subscription?->messages_used ?? 0);
            $mrr = (float) ($plan?->price_monthly ?? 0.00);
            $firstUser = $tenant->users()->withoutGlobalScopes()->first();

            return [
                'id' => $tenant->id,
                'name' => $tenant->business_name ?: ($tenant->name ?: 'Tenant #' . $tenant->id),
                'business_name' => $tenant->business_name,
                'slug' => $tenant->slug,
                'email' => $tenant->email ?: ($firstUser?->email ?? null),
                'phone' => $tenant->phone ?: ($firstUser?->phone ?? null),
                'status' => $tenant->status,
                'plan_name' => $plan?->name ?: 'No plan',
                'plan_slug' => $plan?->slug,
                'payment_status' => $tenant->subscription?->status ?? 'none',
                'auto_renew' => !empty($tenant->subscription?->auto_renew),
                'messages_month' => $msgs,
                'messages_used' => $msgs,
                'mrr' => $mrr,
                'contacts_count' => (int) ($tenant->contacts_count ?? $tenant->contacts()->count()),
                'users_count' => (int) $tenant->users_count,
                'waba_count' => (int) $tenant->wabas()->count(),
                'phone_number_count' => (int) $tenant->phone_numbers()->count(),
                'last_login_at' => $tenant->last_login_at?->toIso8601String(),
                'created_at' => $tenant->created_at?->toIso8601String() ?? now()->toIso8601String(),
            ];
        });

        return response()->json([
            'data' => $items->values(),
            'meta' => [
                'current_page' => $tenants->currentPage(),
                'last_page' => $tenants->lastPage(),
                'per_page' => $tenants->perPage(),
                'total' => $tenants->total(),
            ],
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $tenant = Tenant::with([
            'subscription.plan',
            'users' => fn ($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'email', 'role', 'is_active', 'is_online', 'created_at', 'updated_at']),
            'wabas',
            'phoneNumbers',
            'aiAgentConfig',
        ])->findOrFail($id);

        $tenant->loadCount(['contacts', 'messages', 'templates', 'conversations']);

        $params = [
            'tenant' => $this->tenantSummary($tenant),
            'counts' => [
                'contacts' => $tenant->contacts_count,
                'messages' => $tenant->messages_count,
                'templates' => $tenant->templates_count,
                'conversations' => $tenant->conversations_count,
            ],
            'subscription' => $tenant->subscription,
            'users' => $tenant->users,
            'wabas' => $tenant->wabas,
            'phone_numbers' => $tenant->phoneNumbers,
            'meta' => ['connected' => !empty($tenant->wabas)],
            'ai_config' => $tenant->aiAgentConfig,
            'usage' => [
                'messages' => (int) ($tenant->subscription?->messages_used ?? 0),
                'contacts' => $tenant->contacts_count,
            ],
            'recent_messages' => $this->recentMessages($tenant->id),
        ];

        return response()->json([
            'data' => $params,
        ]);
    }

    public function users(int $id, Request $request): JsonResponse
    {
        Tenant::findOrFail($id);

        $users = User::withoutGlobalScopes()
            ->where('tenant_id', $id)
            ->orderByDesc('created_at')
            ->get(['id', 'tenant_id', 'name', 'email', 'role', 'is_active', 'is_online', 'max_concurrent_chats', 'created_at', 'updated_at', 'last_login_at']);

        return response()->json(['data' => $users]);
    }

    public function contacts(int $id, Request $request): JsonResponse
    {
        Tenant::findOrFail($id);

        $query = Contact::withoutGlobalScopes()->where('tenant_id', $id);

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $contacts = $query->orderByDesc('created_at')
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

    public function conversations(int $id, Request $request): JsonResponse
    {
        Tenant::findOrFail($id);

        $query = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $id)
            ->with([
                'contact' => fn ($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'phone', 'email']),
                'assignedAgent' => fn ($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'email']),
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('last_message_preview', 'like', "%{$search}%")
                    ->orWhereHas('contact', fn ($c) => $c->withoutGlobalScopes()->where('name', 'like', "%{$search}%")->orWhere('phone', 'like', "%{$search}%"));
            });
        }

        $conversations = $query->orderByDesc('last_message_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => $conversations->items(),
            'meta' => [
                'current_page' => $conversations->currentPage(),
                'last_page' => $conversations->lastPage(),
                'per_page' => $conversations->perPage(),
                'total' => $conversations->total(),
            ],
        ]);
    }

    public function conversationMessages(int $id, int $conversationId, Request $request): JsonResponse
    {
        Tenant::findOrFail($id);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $conversationId)
            ->where('tenant_id', $id)
            ->with([
                'contact' => fn ($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'phone', 'email']),
                'assignedAgent' => fn ($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'email']),
            ])
            ->firstOrFail();

        $messages = Message::withoutGlobalScopes()
            ->where('conversation_id', $conversationId)
            ->where('tenant_id', $id)
            ->orderBy('created_at')
            ->paginate($request->integer('per_page', 50));

        return response()->json([
            'data' => [
                'conversation' => $conversation,
                'messages' => $messages->items(),
                'meta' => [
                    'current_page' => $messages->currentPage(),
                    'last_page' => $messages->lastPage(),
                    'per_page' => $messages->perPage(),
                    'total' => $messages->total(),
                ],
            ],
        ]);
    }

    public function allUsers(Request $request): JsonResponse
    {
        $query = User::withoutGlobalScopes()
            ->with([
                'tenant' => fn ($q) => $q->select(['id', 'business_name', 'name', 'slug', 'status', 'trial_ends_at']),
                'tenant.subscription.plan:id,name,slug',
            ]);

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('role')) {
            $query->where('role', $request->input('role'));
        }

        if ($request->filled('status')) {
            $query->where('is_active', $request->input('status') === 'active' ? 1 : 0);
        }

        $users = $query->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 25));

        return response()->json([
            'data' => $users->items(),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page' => $users->lastPage(),
                'per_page' => $users->perPage(),
                'total' => $users->total(),
            ],
        ]);
    }

    public function destroyUser(int $id): JsonResponse
    {
        $user = User::withoutGlobalScopes()->findOrFail($id);

        DB::table('personal_access_tokens')
            ->where('tokenable_type', User::class)
            ->where('tokenable_id', $user->id)
            ->delete();

        Conversation::withoutGlobalScopes()
            ->where('assigned_agent_id', $user->id)
            ->update(['assigned_agent_id' => null]);

        $name = $user->name;
        $email = $user->email;
        $user->delete();

        return response()->json([
            'success' => true,
            'message' => "User {$name} ({$email}) deleted successfully.",
        ]);
    }

    public function destroyAllUsers(): JsonResponse
    {
        DB::table('personal_access_tokens')
            ->where('tokenable_type', User::class)
            ->delete();

        Conversation::withoutGlobalScopes()
            ->whereNotNull('assigned_agent_id')
            ->update(['assigned_agent_id' => null]);

        $count = User::withoutGlobalScopes()->delete();

        return response()->json([
            'success' => true,
            'message' => "Successfully removed {$count} user account(s) across all tenants.",
            'deleted_count' => $count,
        ]);
    }

    protected function recentMessages(int $tenantId): array
    {
        return Message::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->limit(5)
            ->get(['id', 'direction', 'type', 'content', 'status', 'created_at'])
            ->map(function (Message $msg) {
                return [
                    'id' => $msg->id,
                    'direction' => $msg->direction ?? 'inbound',
                    'type' => $msg->type ?? 'text',
                    'content' => $msg->content,
                    'status' => $msg->status ?? 'delivered',
                    'created_at' => $msg->created_at?->toIso8601String() ?? now()->toIso8601String(),
                ];
            })
            ->values()
            ->all();
    }

    protected function tenantSummary(Tenant $tenant): array
    {
        $subscription = $tenant->subscription;
        $latestInvoice = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->orderByDesc('created_at')
            ->first();

        return [
            'id' => $tenant->id,
            'name' => $tenant->business_name ?? $tenant->name,
            'business_name' => $tenant->business_name,
            'slug' => $tenant->slug,
            'email' => $tenant->email,
            'phone' => $tenant->phone,
            'website' => $tenant->website,
            'business_category' => $tenant->business_category,
            'timezone' => $tenant->timezone,
            'currency' => $tenant->currency,
            'status' => $tenant->status,
            'trial_ends_at' => $tenant->trial_ends_at?->toIso8601String(),
            'last_login_at' => $tenant->last_login_at?->toIso8601String(),
            'created_at' => $tenant->created_at?->toIso8601String(),
            'payment_status' => $subscription?->status ?? 'none',
            'plan_name' => $subscription?->plan?->name ?? 'No plan',
            'plan_slug' => $subscription?->plan?->slug ?? null,
            'latest_invoice' => $latestInvoice ? [
                'amount' => (float) $latestInvoice->amount,
                'currency' => $latestInvoice->currency ?? 'INR',
                'status' => $latestInvoice->status,
                'due_at' => $latestInvoice->due_at?->toIso8601String(),
                'paid_at' => $latestInvoice->paid_at?->toIso8601String(),
            ] : null,
        ];
    }
}
