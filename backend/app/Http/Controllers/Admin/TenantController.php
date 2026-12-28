<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Invoice;
use App\Models\Message;
use App\Models\Subscription;
use App\Models\Template;
use App\Models\Tenant;
use App\Models\User;
use App\Services\Admin\ImpersonationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;

class TenantController extends Controller
{
    public function index(Request $request)
    {
        $query = Tenant::with('subscription.plan')->withCount('users');

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('plan')) {
            $query->whereHas('subscription.plan', fn($q) => $q->where('slug', $request->plan));
        }
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('business_name', 'like', "%{$search}%")
                  ->orWhere('name', 'like', "%{$search}%")
                  ->orWhere('slug', 'like', "%{$search}%")
                  ->orWhere('phone_number', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $tenants = $query->orderByDesc('created_at')->paginate($request->get('per_page', 25));

        $rows = $tenants->getCollection()->map(function ($tenant) {
            $subscription = $tenant->subscription;
            return [
                'id'            => $tenant->id,
                'name'          => $tenant->business_name ?? $tenant->name,
                'business_name' => $tenant->business_name,
                'slug'          => $tenant->slug,
                'email'         => $tenant->email,
                'phone'         => $tenant->phone_number ?? $tenant->phone,
                'status'        => $tenant->status,
                'plan_name'     => $subscription?->plan?->name ?? 'No plan',
                'plan_slug'     => $subscription?->plan?->slug ?? null,
                'messages_month'=> (int) ($subscription?->messages_used ?? 0),
                'payment_status'=> $subscription?->status ?? 'none',
                'auto_renew'    => !empty($subscription?->auto_renew),
                'mrr'           => 0,
                'contacts_count'=> $tenant->contacts()->count(),
                'users_count'   => (int) $tenant->users_count,
                'last_login_at' => $tenant->last_login_at?->toIso8601String(),
                'created_at'    => $tenant->created_at?->toIso8601String(),
            ];
        });

        return response()->json([
            'data' => $rows->values(),
            'meta' => [
                'current_page' => $tenants->currentPage(),
                'last_page'    => $tenants->lastPage(),
                'per_page'     => $tenants->perPage(),
                'total'        => $tenants->total(),
            ],
        ]);
    }

    public function show($id)
    {
        $tenant = Tenant::with([
            'subscription.plan',
            'users' => fn($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'email', 'role', 'is_active', 'is_online', 'created_at', 'updated_at']),
            'wabas',
            'phoneNumbers',
            'aiAgentConfig',
        ])->findOrFail($id);

        $tenant->loadCount(['contacts', 'messages', 'templates', 'conversations']);

        $params = [
            'tenant'          => $this->tenantSummary($tenant),
            'counts'          => [
                'contacts'      => $tenant->contacts_count,
                'messages'      => $tenant->messages_count,
                'templates'     => $tenant->templates_count,
                'conversations' => $tenant->conversations_count,
            ],
            'subscription'    => $tenant->subscription,
            'users'           => $tenant->users,
            'wabas'           => $tenant->wabas,
            'phone_numbers'   => $tenant->phoneNumbers,
            'meta'            => !empty($tenant->wabas) ? ['connected' => true] : ['connected' => false],
            'ai_config'       => $tenant->aiAgentConfig,
            'usage'           => [
                'messages'      => (int) ($tenant->subscription?->messages_used ?? 0),
                'contacts'      => $tenant->contacts_count,
            ],
            'recent_messages' => Message::withoutGlobalScopes()
                ->where('tenant_id', $tenant->id)
                ->orderByDesc('created_at')
                ->limit(5)
                ->get(['id', 'direction', 'type', 'content', 'status', 'created_at']),
        ];

        return response()->json(['data' => $params]);
    }

    public function users($id, Request $request)
    {
        $tenant = Tenant::findOrFail($id);

        $users = User::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->orderByDesc('created_at')
            ->get(['id', 'tenant_id', 'name', 'email', 'role', 'is_active', 'is_online', 'max_concurrent_chats', 'created_at', 'updated_at', 'last_login_at']);

        return response()->json(['data' => $users]);
    }

    public function contacts($id, Request $request)
    {
        $tenant = Tenant::findOrFail($id);

        $query = Contact::withoutGlobalScopes()->where('tenant_id', $tenant->id);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $contacts = $query->orderByDesc('created_at')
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

    public function conversations($id, Request $request)
    {
        $tenant = Tenant::findOrFail($id);

        $query = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->with([
                'contact' => fn($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'phone', 'email']),
                'assignedAgent' => fn($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'email']),
            ]);

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('last_message_preview', 'like', "%{$search}%")
                  ->orWhereHas('contact', fn($c) => $c->withoutGlobalScopes()->where('name', 'like', "%{$search}%")->orWhere('phone', 'like', "%{$search}%"));
            });
        }

        $conversations = $query->orderByDesc('last_message_at')
            ->paginate($request->get('per_page', 25));

        return response()->json([
            'data' => $conversations->items(),
            'meta' => [
                'current_page' => $conversations->currentPage(),
                'last_page'    => $conversations->lastPage(),
                'per_page'     => $conversations->perPage(),
                'total'        => $conversations->total(),
            ],
        ]);
    }

    public function conversationMessages($id, $conversationId, Request $request)
    {
        $tenant = Tenant::findOrFail($id);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $conversationId)
            ->where('tenant_id', $tenant->id)
            ->with([
                'contact' => fn($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'phone', 'email']),
                'assignedAgent' => fn($q) => $q->withoutGlobalScopes()->select(['id', 'tenant_id', 'name', 'email']),
            ])
            ->firstOrFail();

        $messages = Message::withoutGlobalScopes()
            ->where('conversation_id', $conversationId)
            ->where('tenant_id', $tenant->id)
            ->orderBy('created_at')
            ->paginate($request->get('per_page', 50));

        return response()->json([
            'data' => [
                'conversation' => $conversation,
                'messages'     => $messages->items(),
                'meta'         => [
                    'current_page' => $messages->currentPage(),
                    'last_page'    => $messages->lastPage(),
                    'per_page'     => $messages->perPage(),
                    'total'        => $messages->total(),
                ],
            ],
        ]);
    }

    public function allUsers(Request $request)
    {
        $query = User::withoutGlobalScopes()
            ->with([
                'tenant' => fn($q) => $q->select(['id', 'business_name', 'name', 'slug', 'status', 'trial_ends_at']),
                'tenant.subscription.plan:id,name,slug',
            ]);

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }
        if ($request->filled('role')) {
            $query->where('role', $request->role);
        }
        if ($request->filled('status')) {
            $query->where('is_active', $request->status === 'active' ? 1 : 0);
        }

        $users = $query->orderByDesc('created_at')
            ->paginate($request->get('per_page', 25))
            ->withQueryString();

        return response()->json([
            'data' => $users->items(),
            'meta' => [
                'current_page' => $users->currentPage(),
                'last_page'    => $users->lastPage(),
                'per_page'     => $users->perPage(),
                'total'        => $users->total(),
            ],
        ]);
    }

    protected function tenantSummary(Tenant $tenant): array
    {
        $subscription = $tenant->subscription;
        $latestInvoice = Invoice::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->orderByDesc('created_at')
            ->first();

        return [
            'id'            => $tenant->id,
            'name'          => $tenant->business_name ?? $tenant->name,
            'business_name' => $tenant->business_name,
            'slug'          => $tenant->slug,
            'email'         => $tenant->email,
            'phone'         => $tenant->phone_number ?? $tenant->phone,
            'website'       => $tenant->website,
            'business_category' => $tenant->business_category,
            'timezone'      => $tenant->timezone,
            'currency'      => $tenant->currency,
            'status'        => $tenant->status,
            'trial_ends_at'=> $tenant->trial_ends_at?->toIso8601String(),
            'last_login_at'=> $tenant->last_login_at?->toIso8601String(),
            'created_at'    => $tenant->created_at?->toIso8601String(),
            'payment_status'=> $subscription?->status ?? 'none',
            'plan_name'     => $subscription?->plan?->name ?? 'No plan',
            'plan_slug'     => $subscription?->plan?->slug ?? null,
            'latest_invoice'=> $latestInvoice ? [
                'amount'  => (float) $latestInvoice->amount,
                'currency'=> $latestInvoice->currency ?? 'INR',
                'status'  => $latestInvoice->status,
                'due_at'  => $latestInvoice->due_at?->toIso8601String(),
                'paid_at' => $latestInvoice->paid_at?->toIso8601String(),
            ] : null,
        ];
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'business_name' => 'required|string|max:255',
            'slug'          => 'required|string|max:255|unique:tenants,slug',
            'phone_number'  => 'required|string|max:20',
            'email'         => 'required|email|max:255',
            'admin_name'    => 'required|string|max:255',
            'admin_password'=> 'required|string|min:8',
            'plan_slug'     => 'nullable|string',
        ]);

        $tenant = Tenant::create([
            'business_name' => $validated['business_name'],
            'slug'          => $validated['slug'],
            'phone_number'  => $validated['phone_number'],
            'email'         => $validated['email'],
            'status'        => 'active',
        ]);

        $user = User::withoutGlobalScopes()->create([
            'name'          => $validated['admin_name'],
            'email'         => $validated['email'],
            'password_hash' => Hash::make($validated['admin_password']),
            'tenant_id'     => $tenant->id,
            'role'          => 'admin',
        ]);

        if (!empty($validated['plan_slug'])) {
            $plan = \App\Models\Plan::where('slug', $validated['plan_slug'])->first();
            if ($plan) {
                Subscription::create([
                    'tenant_id' => $tenant->id,
                    'plan_id'   => $plan->id,
                    'status'    => 'active',
                    'starts_at' => now(),
                ]);
            }
        }

        return response()->json(['data' => $tenant->load('subscription')], 201);
    }

    public function update(Request $request, $id)
    {
        $tenant = Tenant::findOrFail($id);

        $validated = $request->validate([
            'business_name' => 'sometimes|string|max:255',
            'slug'          => 'sometimes|string|max:255|unique:tenants,slug,' . $id,
            'phone_number'  => 'sometimes|string|max:20',
            'email'         => 'sometimes|email|max:255',
        ]);

        $tenant->update($validated);

        return response()->json(['data' => $tenant]);
    }

    public function suspend($id)
    {
        $tenant = Tenant::findOrFail($id);
        $tenant->update(['status' => 'suspended']);

        return response()->json(['message' => 'Tenant suspended.', 'data' => $tenant]);
    }

    public function activate($id)
    {
        $tenant = Tenant::findOrFail($id);
        $tenant->update(['status' => 'active']);

        // Admin has full permissions: activating tenant unlocks their plan subscription
        $sub = $tenant->subscription;
        if (!$sub) {
            $starterPlan = \App\Models\Plan::where('slug', 'starter')->first() ?? \App\Models\Plan::first();
            if ($starterPlan) {
                Subscription::create([
                    'tenant_id'          => $tenant->id,
                    'plan_id'            => $starterPlan->id,
                    'status'             => 'active',
                    'starts_at'          => now(),
                    'current_period_end' => now()->addYear(),
                ]);
            }
        } else {
            $sub->update([
                'status'             => 'active',
                'current_period_end' => now()->addYear(),
            ]);
        }

        return response()->json([
            'message' => 'Tenant activated and unlocked by Super Admin.',
            'data'    => $tenant->load('subscription.plan'),
        ]);
    }

    public function unlockPlan(Request $request, $id)
    {
        try {
            $tenant = Tenant::findOrFail($id);
            $planSlug = $request->input('plan_slug', 'professional');
            $provider = $request->input('payment_provider', 'phonepe_manual');
            $refId = $request->input('ref_id', 'MANUAL-' . strtoupper(substr(uniqid(), -6)));
            
            $plan = \App\Models\Plan::where('slug', $planSlug)->first() 
                 ?? \App\Models\Plan::where('slug', 'enterprise')->first()
                 ?? \App\Models\Plan::first();

            if (!$plan) {
                $plan = \App\Models\Plan::firstOrCreate(
                    ['slug' => 'professional'],
                    [
                        'name' => 'Professional',
                        'price_monthly' => 2499,
                        'price_yearly' => 24990,
                        'message_quota' => 15000,
                        'max_agents' => 5,
                        'max_waba' => 3,
                        'max_contacts' => 25000,
                        'max_campaigns' => 50,
                        'is_active' => true,
                        'sort_order' => 2,
                        'features' => ['broadcast', 'flows', 'ai_agent', 'templates', 'catalog', 'analytics'],
                    ]
                );
            }

            $tenant->update([
                'status'        => 'active',
                'trial_ends_at' => now()->addYears(2),
            ]);

            // Ensure column can accept any provider name or fallback to standard manual
            try {
                \Illuminate\Support\Facades\DB::statement("ALTER TABLE subscriptions MODIFY payment_provider VARCHAR(100) NULL DEFAULT 'manual'");
            } catch (\Throwable $e) {
            }

            $dbProvider = in_array(strtolower($provider), ['razorpay', 'stripe', 'manual', 'paid', 'phonepe', 'phonepe_manual']) ? strtolower($provider) : 'manual';

            // Clean up / synchronize any older subscription records so only 1 clean active subscription remains
            Subscription::where('tenant_id', $tenant->id)->update([
                'plan_id'              => $plan->id,
                'status'               => 'active',
                'payment_provider'     => $dbProvider,
                'current_period_start' => now(),
                'current_period_end'   => now()->addYears(2),
                'auto_renew'           => true,
            ]);

            $sub = Subscription::updateOrCreate(
                ['tenant_id' => $tenant->id],
                [
                    'plan_id'                  => $plan->id,
                    'status'                   => 'active',
                    'payment_provider'         => $dbProvider,
                    'payment_subscription_id'  => 'sub_' . strtolower(preg_replace('/[^a-zA-Z0-9_]/', '_', $provider)) . '_' . $tenant->id,
                    'current_period_start'     => now(),
                    'current_period_end'       => now()->addYears(2),
                    'messages_used'            => 0,
                    'contacts_used'            => 0,
                    'auto_renew'               => true,
                ]
            );

            // Record paid invoice for revenue accounting
            try {
                Invoice::create([
                    'tenant_id'       => $tenant->id,
                    'subscription_id' => $sub->id,
                    'invoice_number'  => 'INV-MAN-' . strtoupper(substr(uniqid(), -8)),
                    'amount'          => (float) ($plan->price_monthly ?? 2499),
                    'currency'        => 'INR',
                    'status'          => 'paid',
                    'payment_id'      => $refId ?: ('PHONEPE-' . time()),
                    'paid_at'         => now(),
                    'due_at'          => now(),
                ]);
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Invoice creation skipped: ' . $e->getMessage());
            }

            return response()->json([
                'success' => true,
                'message' => "Workspace '{$tenant->business_name}' successfully unlocked with {$plan->name} plan via PhonePe/Manual payment.",
                'data'    => $tenant->load('subscription.plan'),
            ]);
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Unlock plan error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'message' => 'Failed to unlock tenant: ' . $e->getMessage(),
            ], 500);
        }
    }

    public function destroy($id)
    {
        $tenant = Tenant::withoutGlobalScopes()->findOrFail($id);
        $name = $tenant->business_name ?: $tenant->slug;

        \Illuminate\Support\Facades\DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        $userIds = User::withoutGlobalScopes()->where('tenant_id', $tenant->id)->pluck('id');
        if ($userIds->isNotEmpty()) {
            \Illuminate\Support\Facades\DB::table('personal_access_tokens')
                ->where('tokenable_type', User::class)
                ->whereIn('tokenable_id', $userIds)
                ->delete();
        }

        User::withoutGlobalScopes()->where('tenant_id', $tenant->id)->delete();

        $tablesWithTenantId = [
            'flow_executions',
            'flows',
            'campaigns',
            'segments',
            'templates',
            'internal_notes',
            'quick_replies',
            'messages',
            'conversations',
            'contacts',
            'phone_numbers',
            'wabas',
            'ai_agent_configs',
            'subscriptions',
            'invoices',
            'analytics_daily',
            'feature_flag_tenants',
            'abuse_scores',
            'impersonation_logs',
            'audit_logs',
        ];

        foreach ($tablesWithTenantId as $tbl) {
            if (\Illuminate\Support\Facades\Schema::hasTable($tbl)) {
                try {
                    \Illuminate\Support\Facades\DB::table($tbl)->where('tenant_id', $tenant->id)->delete();
                } catch (\Throwable $e) {
                }
            }
        }

        $tenant->delete();

        \Illuminate\Support\Facades\DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        return response()->json(['message' => "Tenant {$name} deleted successfully."]);
    }

    public function destroyAll()
    {
        $count = Tenant::withoutGlobalScopes()->count();

        \Illuminate\Support\Facades\DB::statement('SET FOREIGN_KEY_CHECKS=0;');

        $tenantTables = [
            'personal_access_tokens',
            'flow_executions',
            'flows',
            'campaigns',
            'segments',
            'templates',
            'internal_notes',
            'quick_replies',
            'messages',
            'conversations',
            'contacts',
            'phone_numbers',
            'wabas',
            'ai_agent_configs',
            'subscriptions',
            'invoices',
            'analytics_daily',
            'feature_flag_tenants',
            'abuse_scores',
            'impersonation_logs',
            'audit_logs',
            'users',
            'tenants',
        ];

        foreach ($tenantTables as $tbl) {
            if (\Illuminate\Support\Facades\Schema::hasTable($tbl)) {
                try {
                    \Illuminate\Support\Facades\DB::table($tbl)->delete();
                } catch (\Throwable $e) {
                }
            }
        }

        \Illuminate\Support\Facades\DB::statement('SET FOREIGN_KEY_CHECKS=1;');

        return response()->json([
            'success' => true,
            'message' => "Successfully deleted {$count} workspace(s) and all associated data.",
            'deleted_count' => $count,
        ]);
    }

    public function impersonate($id, Request $request)
    {
        $tenant = Tenant::findOrFail($id);

        $token = $request->bearerToken();
        $accessToken = $token ? PersonalAccessToken::findToken($token) : null;
        $admin = $accessToken ? $accessToken->tokenable : null;

        if (!$admin) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        $sessionData = (new ImpersonationService)->createImpersonationSession(
            $admin,
            $tenant
        );

        return response()->json([
            'url' => $sessionData['url'],
            'data' => [
                'impersonation_token' => explode('=', $sessionData['url'])[1],
                'tenant'              => $tenant->only('id', 'business_name', 'slug'),
            ],
        ]);
    }

    public function destroyUser($id)
    {
        $user = User::withoutGlobalScopes()->findOrFail($id);
        $name = $user->name;
        $email = $user->email;

        \Illuminate\Support\Facades\DB::table('personal_access_tokens')
            ->where('tokenable_type', User::class)
            ->where('tokenable_id', $user->id)
            ->delete();

        Conversation::withoutGlobalScopes()
            ->where('assigned_agent_id', $user->id)
            ->update(['assigned_agent_id' => null]);

        $user->delete();

        return response()->json([
            'message' => "User {$name} ({$email}) deleted successfully.",
        ]);
    }

    public function destroyAllUsers()
    {
        \Illuminate\Support\Facades\DB::table('personal_access_tokens')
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
}
