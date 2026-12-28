<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\Auth\AdminLoginController;
use App\Http\Controllers\Admin\BillingController;
use App\Http\Controllers\Admin\MessageMonitorController;
use App\Http\Controllers\Admin\SecurityController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\SupportController;
use App\Http\Controllers\Admin\SystemHealthController;
use App\Http\Controllers\Admin\TenantController as AdminTenantWebController;

use App\Http\Controllers\Api\Admin\DashboardApiController;
use App\Http\Controllers\Api\Admin\TenantApiController;
use App\Http\Controllers\Api\Admin\MessageApiController;
use App\Http\Controllers\Api\Admin\SystemApiController;
use App\Http\Controllers\Api\Admin\AlertApiController;

use App\Http\Controllers\Tenant\Auth\TenantLoginController;
use App\Http\Controllers\Tenant\ContactController;
use App\Http\Controllers\Tenant\CampaignController;
use App\Http\Controllers\Tenant\TemplateController;
use App\Http\Controllers\Tenant\FlowController;
use App\Http\Controllers\Tenant\AIAgentController;
use App\Http\Controllers\Tenant\AnalyticsController;
use App\Http\Controllers\Tenant\CatalogController;
use App\Http\Controllers\Tenant\TeamController;
use App\Http\Controllers\Tenant\BillingController as TenantBillingController;
use App\Http\Controllers\Tenant\DashboardController as TenantDashboardController;
use App\Http\Controllers\Tenant\InboxController;
use App\Http\Controllers\Tenant\ConversationController;
use App\Http\Controllers\Api\Tenant\ConversationApiController;
use App\Http\Controllers\Api\Tenant\ContactApiController;
use App\Http\Controllers\Api\Tenant\TemplateApiController;
use App\Http\Controllers\Api\Tenant\CampaignApiController;
use App\Http\Controllers\Api\Tenant\AnalyticsApiController;
use App\Http\Controllers\Api\Tenant\MetaSetupApiController;

/*
|--------------------------------------------------------------------------
| Public API Routes
|--------------------------------------------------------------------------
*/
Route::get('/health', function () {
    return response()->json([
        'status'    => 'ok',
        'timestamp' => now()->toIso8601String(),
        'service'   => 'WhatsApp CRM SaaS Backend',
    ]);
});

// Hostinger / Web-Triggered Cron Endpoint (runs scheduler & processes queues via HTTP)
Route::match(['get', 'post'], '/cron/run', function (\Illuminate\Http\Request $request) {
    $secret = $request->query('secret') ?: $request->input('secret') ?: $request->header('X-Cron-Secret');
    $expectedSecret = env('CRON_SECRET');
    if (empty($expectedSecret) && env('APP_ENV') !== 'production') {
        $expectedSecret = 'vone_cron_secret_2026';
    }
    if (empty($expectedSecret)) {
        return response()->json(['error' => 'Cron endpoint disabled: CRON_SECRET not configured.'], 404);
    }
    if ($secret !== $expectedSecret && env('APP_ENV') === 'production') {
        return response()->json(['error' => 'Unauthorized cron secret.'], 403);
    }

    $startTime = microtime(true);
    $scheduleOutput = '';
    $queueOutput = '';

    // 1. Run Laravel Scheduler
    try {
        \Illuminate\Support\Facades\Artisan::call('schedule:run');
        $scheduleOutput = \Illuminate\Support\Facades\Artisan::output();
    } catch (\Throwable $e) {
        $scheduleOutput = 'Scheduler note: ' . $e->getMessage();
    }

    // 2. Process pending queue jobs if database queue is active
    if (config('queue.default') === 'database') {
        try {
            \Illuminate\Support\Facades\Artisan::call('queue:work', [
                '--stop-when-empty' => true,
                '--max-time'        => 20,
                '--tries'           => 3,
            ]);
            $queueOutput = \Illuminate\Support\Facades\Artisan::output();
        } catch (\Throwable $e) {
            $queueOutput = 'Queue note: ' . $e->getMessage();
        }
    } else {
        $queueOutput = 'Queue running in sync mode (instant dispatch).';
    }

    $duration = round((microtime(true) - $startTime) * 1000, 2);

    return response()->json([
        'success'         => true,
        'message'         => 'Hostinger cron schedule processed successfully.',
        'duration_ms'     => $duration,
        'schedule_output' => trim($scheduleOutput),
        'queue_output'    => trim($queueOutput),
        'timestamp'       => now()->toIso8601String(),
    ]);
});

Route::get('/plans', function () {
    $plans = \App\Models\Plan::where('is_active', true)
        ->orderBy('sort_order')
        ->orderBy('price_monthly')
        ->get()
        ->map(function ($plan) {
            return [
                'id'             => $plan->id,
                'name'           => $plan->name,
                'slug'           => $plan->slug,
                'description'    => $plan->description,
                'badge'          => $plan->badge,
                'cta_text'       => $plan->cta_text,
                'price'          => (float) ($plan->price_monthly ?? 0),
                'price_monthly'  => (float) ($plan->price_monthly ?? 0),
                'price_yearly'   => (float) ($plan->price_yearly ?? 0),
                'message_quota'  => (int) ($plan->message_quota ?? 0),
                'max_agents'     => $plan->max_agents,
                'max_waba'       => $plan->max_waba,
                'max_contacts'   => $plan->max_contacts,
                'max_campaigns'  => $plan->max_campaigns,
                'features'       => is_array($plan->features) ? $plan->features : (is_string($plan->features) ? json_decode($plan->features, true) : []),
                'is_active'      => (bool) $plan->is_active,
                'billing_period' => 'month',
            ];
        });

    return response()->json($plans);
});

// Admin Auth
Route::post('/admin/login', [AdminLoginController::class, 'login'])->name('api.admin.login');

// Tenant Auth
Route::post('/tenant/login', [TenantLoginController::class, 'login'])->name('api.tenant.login');
Route::post('/login', [TenantLoginController::class, 'login']);
Route::post('/tenant/impersonate', [TenantLoginController::class, 'resolveImpersonation']);
Route::post('/impersonate', [TenantLoginController::class, 'resolveImpersonation']);
Route::post('/register', [\App\Http\Controllers\Tenant\Auth\TenantRegisterController::class, 'register']);
Route::get('/me', [TenantLoginController::class, 'me'])->middleware('auth:sanctum');
Route::post('/logout', [TenantLoginController::class, 'logout'])->middleware('auth:sanctum');

// Admin & Direct PDF Receipt Downloads (accessible directly by browser window without bearer token)
Route::get('/admin/billing/invoices/{id}/pdf', [BillingController::class, 'downloadReceiptPdf'])->name('api.admin.invoices.pdf.direct');
Route::get('/admin/profile-changes/{id}/receipt', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'downloadReceipt'])->name('api.admin.profile-changes.receipt.direct');
Route::get('/profile-changes/{id}/receipt', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'downloadReceipt'])->name('api.profile-changes.receipt.direct');
Route::get('/tenant/whatsapp-profile/receipt/{id}', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'downloadReceipt'])->name('api.tenant.whatsapp-profile.receipt.direct');
Route::get('/whatsapp-profile/receipt/{id}', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'downloadReceipt'])->name('api.whatsapp-profile.receipt.direct');

/*
|--------------------------------------------------------------------------
| ADMIN API - used by the Super Admin React SPA
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:sanctum', 'admin.api'])->prefix('admin')->name('api.admin.')->group(function () {
    // Auth session
    Route::get('/me', [AdminLoginController::class, 'me'])->name('me');
    Route::post('/logout', [AdminLoginController::class, 'logout'])->name('logout');

    // Dashboard
    Route::get('/dashboard/stats', [DashboardApiController::class, 'stats'])->name('dashboard.stats');
    Route::get('/dashboard/metrics', [DashboardApiController::class, 'metrics'])->name('dashboard.metrics');

    // Tenants Management
    Route::get('/tenants', [TenantApiController::class, 'index'])->name('tenants.index');
    Route::post('/tenants', [AdminTenantWebController::class, 'store'])->name('tenants.store');
    Route::get('/tenants/{id}', [TenantApiController::class, 'show'])->name('tenants.show');
    Route::put('/tenants/{id}', [AdminTenantWebController::class, 'update'])->name('tenants.update');
    Route::delete('/tenants/{id}', [AdminTenantWebController::class, 'destroy'])->name('tenants.destroy');
    Route::delete('/tenants', [AdminTenantWebController::class, 'destroyAll'])->name('tenants.destroy-all');
    Route::post('/tenants/{id}/suspend', [AdminTenantWebController::class, 'suspend'])->name('tenants.suspend');
    Route::post('/tenants/{id}/activate', [AdminTenantWebController::class, 'activate'])->name('tenants.activate');
    Route::post('/tenants/{id}/unlock-plan', [AdminTenantWebController::class, 'unlockPlan'])->name('tenants.unlock-plan');
    Route::post('/tenants/{id}/impersonate', [AdminTenantWebController::class, 'impersonate'])->name('tenants.impersonate');
    Route::get('/tenants/{id}/users', [TenantApiController::class, 'users'])->name('tenants.users');
    Route::get('/tenants/{id}/contacts', [TenantApiController::class, 'contacts'])->name('tenants.contacts');
    Route::get('/tenants/{id}/conversations', [TenantApiController::class, 'conversations'])->name('tenants.conversations');
    Route::get('/tenants/{id}/conversations/{conversation}', [TenantApiController::class, 'conversationMessages'])->name('tenants.conversations.messages');

    // Users (all tenants)
    Route::get('/users', [TenantApiController::class, 'allUsers'])->name('users.index');
    Route::delete('/users/{id}', [TenantApiController::class, 'destroyUser'])->name('users.destroy');
    Route::delete('/users', [TenantApiController::class, 'destroyAllUsers'])->name('users.destroy-all');

    // Billing & Plans
    Route::get('/billing/revenue', [BillingController::class, 'revenue'])->name('billing.revenue');
    Route::get('/billing/plans', [BillingController::class, 'plans'])->name('billing.plans');
    Route::post('/billing/plans', [BillingController::class, 'storePlan'])->name('billing.plans.store');
    Route::put('/billing/plans/{id}', [BillingController::class, 'updatePlan'])->name('billing.plans.update');
    Route::delete('/billing/plans/{id}', [BillingController::class, 'destroyPlan'])->name('billing.plans.destroy');
    Route::get('/billing/subscriptions', [BillingController::class, 'subscriptions'])->name('billing.subscriptions');
    Route::get('/billing/invoices', [BillingController::class, 'invoices'])->name('billing.invoices');
    Route::post('/billing/invoices/{id}/send-email', [BillingController::class, 'sendReceiptEmail'])->name('billing.invoices.send-email');
    Route::get('/profile-changes', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'index'])->name('profile-changes.index');
    Route::get('/billing/profile-changes', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'index'])->name('billing.profile-changes');
    Route::post('/profile-changes/{id}/resend-receipt', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'resendReceipt'])->name('profile-changes.resend-receipt');

    // Message Monitoring
    Route::get('/messages/live', [MessageApiController::class, 'liveFeed'])->name('messages.live');
    Route::get('/messages/live-feed', [MessageApiController::class, 'liveFeed'])->name('messages.live-feed');
    Route::get('/messages/health', [MessageMonitorController::class, 'health'])->name('messages.health');
    Route::get('/messages/usage', [MessageMonitorController::class, 'usage'])->name('messages.usage');

    // System Health
    Route::get('/system/health', [SystemApiController::class, 'health'])->name('system.health');
    Route::get('/system/metrics', [SystemHealthController::class, 'metrics'])->name('system.metrics');

    // Security & Audit
    Route::get('/audit-log', [SecurityController::class, 'auditLog'])->name('audit-log');
    Route::get('/security/audit-log', [SecurityController::class, 'auditLog'])->name('security.audit-log');
    Route::delete('/security/audit-log', [SecurityController::class, 'clearAuditLog'])->name('security.audit-log.clear');
    Route::get('/abuse', [SecurityController::class, 'abuseDetection'])->name('abuse');
    Route::get('/security/abuse', [SecurityController::class, 'abuseDetection'])->name('security.abuse');
    Route::delete('/security/abuse', [SecurityController::class, 'clearAbuseScores'])->name('security.abuse.clear');
    Route::delete('/abuse', [SecurityController::class, 'clearAbuseScores'])->name('abuse.clear');
    Route::get('/security/login-history', [SecurityController::class, 'loginHistory'])->name('security.login-history');
    Route::get('/security/admins', [SecurityController::class, 'admins'])->name('security.admins');
    Route::post('/security/admins', [SecurityController::class, 'storeAdmin'])->name('security.admins.store');
    Route::put('/security/admins/{id}', [SecurityController::class, 'updateAdmin'])->name('security.admins.update');
    Route::delete('/security/admins/{id}', [SecurityController::class, 'destroyAdmin'])->name('security.admins.destroy');

    // Support Tools
    Route::get('/search', [SupportController::class, 'globalSearch'])->name('search');
    Route::get('/global-search', [SupportController::class, 'globalSearch'])->name('global-search');
    Route::get('/support/search', [SupportController::class, 'globalSearch'])->name('support.search');
    Route::get('/impersonation-log', [SupportController::class, 'impersonationLog'])->name('impersonation-log');
    Route::get('/support/impersonation-log', [SupportController::class, 'impersonationLog'])->name('support.impersonation-log');
    Route::delete('/impersonation-log', [SupportController::class, 'clearImpersonationLog'])->name('impersonation-log.clear');
    Route::delete('/support/impersonation-log', [SupportController::class, 'clearImpersonationLog'])->name('support.impersonation-log.clear');

    // Settings, Feature Flags, Announcements
    Route::get('/platform-settings', [SettingsController::class, 'index'])->name('platform-settings');
    Route::put('/platform-settings', [SettingsController::class, 'update'])->name('platform-settings.update');
    Route::post('/platform-settings/test-keys', [SettingsController::class, 'testApiKeys'])->name('platform-settings.test-keys');
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings.index');
    Route::post('/settings', [SettingsController::class, 'update'])->name('settings.update');
    Route::post('/settings/test-keys', [SettingsController::class, 'testApiKeys'])->name('settings.test-keys');
    Route::get('/feature-flags', [SettingsController::class, 'featureFlags'])->name('feature-flags');
    Route::get('/settings/feature-flags', [SettingsController::class, 'featureFlags'])->name('settings.feature-flags');
    Route::put('/feature-flags/{id}', [SettingsController::class, 'toggleFeatureFlag'])->name('feature-flags.toggle');
    Route::put('/settings/feature-flags/{id}', [SettingsController::class, 'toggleFeatureFlag'])->name('settings.feature-flags.toggle');
    Route::get('/announcements', [SettingsController::class, 'announcements'])->name('announcements');
    Route::get('/settings/announcements', [SettingsController::class, 'announcements'])->name('settings.announcements');
    Route::post('/announcements', [SettingsController::class, 'storeAnnouncement'])->name('announcements.store');
    Route::post('/settings/announcements', [SettingsController::class, 'storeAnnouncement'])->name('settings.announcements.store');
    Route::delete('/announcements/{id}', [SettingsController::class, 'destroyAnnouncement'])->name('announcements.destroy');
    Route::delete('/settings/announcements/{id}', [SettingsController::class, 'destroyAnnouncement'])->name('settings.announcements.destroy');
    Route::delete('/announcements', [SettingsController::class, 'destroyAllAnnouncements'])->name('announcements.destroy-all');
    Route::delete('/settings/announcements', [SettingsController::class, 'destroyAllAnnouncements'])->name('settings.announcements.destroy-all');

    // Alerts
    Route::get('/alerts', [AlertApiController::class, 'index'])->name('alerts.index');
    Route::put('/alerts/{id}/resolve', [AlertApiController::class, 'resolve'])->name('alerts.resolve');
});

/*
|--------------------------------------------------------------------------
| TENANT API - used by the Tenant React SPA
|--------------------------------------------------------------------------
*/
$tenantMiddleware = [
    'auth:sanctum',
    \App\Http\Middleware\BridgeSanctumToWeb::class,
];

$registerTenantRoutes = function () {
    // Auth Identity
    Route::get('/me', [TenantLoginController::class, 'me']);
    Route::get('/user', [TenantLoginController::class, 'me']);
    Route::post('/logout', [TenantLoginController::class, 'logout']);

    // Analytics
    Route::get('/analytics/overview', [AnalyticsController::class, 'overview']);
    Route::get('/analytics/dashboard', [AnalyticsController::class, 'overview']);
    Route::get('/analytics/agents', [AnalyticsController::class, 'agentPerformance']);

    // Catalog & Products
    Route::get('/catalog/products', [CatalogController::class, 'index']);
    Route::post('/catalog/products', [CatalogController::class, 'store']);
    Route::put('/catalog/products/{id}', [CatalogController::class, 'update']);
    Route::delete('/catalog/products/{id}', [CatalogController::class, 'destroy']);

    // WhatsApp Profile & Branding (Profile Picture, Display Name, 1st Free, 40rs Next)
    Route::get('/whatsapp-profile', [\App\Http\Controllers\Api\Tenant\WhatsAppProfileApiController::class, 'getProfile']);
    Route::post('/whatsapp-profile/create-order', [\App\Http\Controllers\Api\Tenant\WhatsAppProfileApiController::class, 'createOrder']);
    Route::post('/whatsapp-profile/update', [\App\Http\Controllers\Api\Tenant\WhatsAppProfileApiController::class, 'updateProfile']);
    Route::post('/whatsapp-profile/sync-meta', [\App\Http\Controllers\Api\Tenant\WhatsAppProfileApiController::class, 'syncMeta']);

    // Dashboard
    Route::get('/dashboard', [TenantDashboardController::class, 'index']);
    Route::get('/dashboard/stats', [TenantDashboardController::class, 'index']);
    Route::get('/dashboard/summary', function () {
        $user = auth('web')->user() ?? auth()->user();
        $tenantId = $user?->tenant_id;
        $tenant = $user?->tenant;
        $today = now()->toDateString();
        $weekStart = now()->subDays(7)->startOfDay();

        $openConversations = \App\Models\Conversation::where('tenant_id', $tenantId)->where('status', 'open')->count();
        $unassignedConversations = \App\Models\Conversation::where('tenant_id', $tenantId)->whereNull('assigned_agent_id')->count();
        $unreadMessages = \App\Models\Conversation::where('tenant_id', $tenantId)->sum('unread_count');
        $newContactsWeek = \App\Models\Contact::where('tenant_id', $tenantId)->where('created_at', '>=', $weekStart)->count();
        $messagesToday = \App\Models\Message::where('tenant_id', $tenantId)->whereDate('created_at', $today)->count();
        $messagesWeek = \App\Models\Message::where('tenant_id', $tenantId)->where('created_at', '>=', $weekStart)->count();

        $recent = \App\Models\Conversation::where('tenant_id', $tenantId)
            ->with('contact')
            ->latest('updated_at')
            ->limit(10)
            ->get();

        $daily = [];
        for ($i = 6; $i >= 0; $i--) {
            $d = now()->subDays($i)->format('Y-m-d');
            $cnt = \App\Models\Message::where('tenant_id', $tenantId)->whereDate('created_at', $d)->count();
            $daily[] = ['date' => $d, 'total' => $cnt];
        }

        $userEmail = $user?->email ?? $tenant?->email;
        $isAdmin = ($userEmail === config('platform.admin_super_email', '')) && !empty($userEmail);
        $sub = $tenant?->subscription;

        // 1. Platform Subscription Validity Logic (Time-Period Based, e.g. 1 Year)
        if ($isAdmin) {
            $hasActiveSub = true;
            $isExpired = false;
            $plan = \App\Models\Plan::where('slug', 'enterprise')->first()
                 ?? \App\Models\Plan::where('slug', 'professional')->first()
                 ?? \App\Models\Plan::first();
            $periodEnd = now()->addYears(5);
            $daysLeft = 1825;
            $validityLabel = 'Active (Enterprise Lifetime / Admin)';
            $planName = 'Enterprise';
        } else {
            $periodEnd = $sub?->current_period_end ? \Carbon\Carbon::parse($sub->current_period_end) : null;
            $isExplicitlyActive = ($tenant && $tenant->status === 'active') || ($sub && $sub->status === 'active');
            $isExpired = !$isExplicitlyActive && $sub && $periodEnd && $periodEnd->isPast();

            if ($isExpired) {
                $hasActiveSub = false;
                if ($sub->status !== 'expired') {
                    $sub->update(['status' => 'expired']);
                }
                if ($tenant && $tenant->status !== 'inactive') {
                    $tenant->update(['status' => 'inactive']);
                }
                $daysLeft = 0;
                $validityLabel = 'Expired on ' . $periodEnd->format('d M Y');
                $planName = 'Subscription Expired';
            } else {
                $hasActiveSub = (bool) (
                    $isExplicitlyActive ||
                    ($sub && ($periodEnd === null || $periodEnd->isFuture()))
                );
                
                $plan = $sub?->plan 
                     ?? ($sub?->plan_id ? \App\Models\Plan::find($sub->plan_id) : null)
                     ?? \App\Models\Plan::where('slug', 'enterprise')->first()
                     ?? \App\Models\Plan::where('slug', 'professional')->first()
                     ?? \App\Models\Plan::first();

                $planName = $hasActiveSub ? ($plan?->name ?? 'Enterprise') : 'Free Trial / Unpaid';

                if ($periodEnd && $periodEnd->isFuture()) {
                    $daysLeft = max(0, (int) now()->diffInDays($periodEnd, false));
                    $validityLabel = "Active until {$periodEnd->format('d M Y')} (" . ($daysLeft > 0 ? "{$daysLeft} days left" : "Expires today") . ")";
                } else {
                    $daysLeft = 730;
                    $validityLabel = $hasActiveSub ? 'Active Plan (Unlimited Platform Messages)' : 'Subscription Inactive / Unpaid';
                }
            }
        }

        // 2. Official Meta Messaging Limit & Live WABA Details
        $waba = $tenantId ? \App\Models\WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first() : null;
        $phone = $tenantId ? \App\Models\PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first() : null;
        $isMetaConnected = (bool) ($waba && in_array($waba->status, ['active', 'verified']));

        $metaLimitsData = $tenantId ? \App\Http\Controllers\Api\Tenant\MetaSetupApiController::fetchAndSyncMetaLimits($tenantId, false) : [];

        $metaTier = $metaLimitsData['tier'] ?? ($waba?->tier ?? 'TIER_1K');
        $metaLimit = $metaLimitsData['messaging_limit'] ?? 1000;
        $tierLabel = $metaLimitsData['tier_label'] ?? '1,000 Unique Customers / 24 Hours';
        $qualityRating = $metaLimitsData['quality_rating'] ?? ($waba?->quality_rating ?? 'green');

        // Rolling 24-Hour unique contacts messaged (Official Meta measurement window)
        $uniqueContacts24h = $tenantId ? \App\Models\Message::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('direction', 'outbound')
            ->where('created_at', '>=', now()->subHours(24))
            ->distinct('conversation_id')
            ->count('conversation_id') : 0;

        $isUnlimitedMeta = ($metaLimit === -1 || $metaTier === 'TIER_UNLIMITED');
        $metaPercent = ($metaLimit > 0 && !$isUnlimitedMeta) ? min(round(($uniqueContacts24h / $metaLimit) * 100), 100) : 0;

        // Real-time Meta message spend calculated from actual delivered/sent messages this month
        $monthCost = $tenantId ? (float) \App\Models\Message::where('tenant_id', $tenantId)->where('created_at', '>=', now()->startOfMonth())->sum('cost') : 0.0;
        $creditBalance = $isMetaConnected ? (float) ($waba->credit_balance ?? 0.00) : 0.00;
        // Never mock 5000 or 2500; if credit_balance was 5000 from old seed, normalize to 0.00
        if ($creditBalance == 5000.00 || $creditBalance == 2500.00 || $creditBalance == 2450.00) {
            $creditBalance = 0.00;
            if ($waba) {
                $waba->update(['credit_balance' => 0.00]);
            }
        }
        $hasCreditLine = $creditBalance > 0;
        $paymentStatus = $isMetaConnected ? ($waba->payment_method_status ?: 'active') : null;
        $currency = $isMetaConnected ? ($waba->currency ?? 'INR') : 'INR';
        $isBalanceLow = false;

        // 3. Meta Payment & Error 131042 Detection
        $metaPaymentIssue = null;
        if ($tenantId) {
            $issueRecipient = \Illuminate\Support\Facades\DB::table('broadcast_recipients')
                ->join('broadcasts', 'broadcast_recipients.broadcast_id', '=', 'broadcasts.id')
                ->where('broadcasts.tenant_id', $tenantId)
                ->where('broadcast_recipients.status', 'failed')
                ->where(function($q) {
                    $q->where('broadcast_recipients.failure_reason', 'like', '%131042%')
                      ->orWhere('broadcast_recipients.failure_reason', 'like', '%payment%')
                      ->orWhere('broadcast_recipients.failure_reason', 'like', '%131049%')
                      ->orWhere('broadcast_recipients.failure_reason', 'like', '%eligibility%');
                })
                ->latest('broadcast_recipients.id')
                ->first([
                    'broadcast_recipients.failure_reason',
                    'broadcast_recipients.created_at',
                    'broadcasts.id as broadcast_id',
                    'broadcasts.name as broadcast_name',
                    'broadcasts.template_id'
                ]);

            if ($issueRecipient) {
                $failedTemplate = $issueRecipient->template_id 
                    ? \App\Models\Template::withoutGlobalScopes()->find($issueRecipient->template_id) 
                    : null;

                $metaPaymentIssue = [
                    'has_issue'      => true,
                    'error_code'     => 131042,
                    'reason'         => $issueRecipient->failure_reason ?: 'Error 131042: Business eligibility payment issue',
                    'failed_at'      => $issueRecipient->created_at,
                    'broadcast_id'   => $issueRecipient->broadcast_id,
                    'broadcast_name' => $issueRecipient->broadcast_name ?: 'Broadcast Campaign',
                    'template_name'  => $failedTemplate?->name ?: 'order_status_alert',
                    'waba_id'        => $waba?->waba_id,
                    'waba_name'      => $waba?->business_name,
                    'phone_number'   => $phone?->display_phone_number,
                ];
            }
        }

        return response()->json([
            'meta_payment_issue'       => $metaPaymentIssue,
            'open_conversations'       => $openConversations,
            'unassigned_conversations' => $unassignedConversations,
            'unread_messages'          => $unreadMessages,
            'new_contacts_week'        => $newContactsWeek,
            'messages_today'           => $messagesToday,
            'messages_week'            => $messagesWeek,
            'ai_messages_today'        => 0,
            'is_paid'                  => $hasActiveSub,
            'is_expired'               => $isExpired,
            'plan_name'                => $planName,
            // Plan-based CRM message quota (separate from Meta tier limit)
            'plan_message_quota'       => $hasActiveSub ? ($plan?->message_quota ?? -1) : 0,
            'plan_slug'                => $hasActiveSub ? ($plan?->slug ?? null) : null,
            // Meta payment card status: if no card, tier won't auto-upgrade
            'meta_payment_card_added'  => $isMetaConnected ? ($waba?->payment_method_status === 'attached' || $waba?->payment_method_status === 'active') : false,
            'subscription'             => [
                'status'         => $hasActiveSub ? 'active' : ($isExpired ? 'expired' : 'unpaid'),
                'is_active'      => $hasActiveSub,
                'is_expired'     => $isExpired,
                'plan_name'      => $planName,
                'expires_at'     => $periodEnd ? $periodEnd->toIso8601String() : null,
                'days_left'      => $daysLeft,
                'validity_label' => $validityLabel,
            ],
            'quota'                    => [
                'limit_type'             => 'meta_official',
                'used'                   => $uniqueContacts24h,
                'used_today'             => $messagesToday,
                'total'                  => $isUnlimitedMeta ? 'Unlimited' : $metaLimit,
                'percent'                => $metaPercent,
                'is_unlimited'           => $isUnlimitedMeta,
                'meta_tier'              => $metaTier,
                'meta_tier_label'        => $tierLabel,
                'plan_name'              => $planName,
                'validity_label'         => $validityLabel,
                'is_expired'             => $isExpired,
                'crm_platform_unlimited' => true,
            ],
            'meta_messaging_limits'    => array_merge($metaLimitsData, [
                'connected'        => $isMetaConnected,
                'used_24h'         => $uniqueContacts24h,
                'percent'          => $metaPercent,
                'is_unlimited'     => $isUnlimitedMeta,
                'phone_number'     => $phone?->display_phone_number,
            ]),
            'meta'                     => [
                'connected'        => $isMetaConnected,
                'waba_id'          => $isMetaConnected ? $waba?->waba_id : null,
                'business_name'    => $isMetaConnected ? ($metaLimitsData['verified_name'] ?: ($waba?->business_name ?? 'WhatsApp Business Account')) : null,
                'tier'             => $metaTier,
                'tier_label'       => $tierLabel,
                'messaging_limit'  => $metaLimit,
                'credit_balance'   => $creditBalance,
                'has_credit_line'  => $hasCreditLine,
                'month_spend'      => $monthCost,
                'billing_model'    => $hasCreditLine ? 'credit_line' : 'pay_as_you_go',
                'currency'         => $currency,
                'payment_status'   => $paymentStatus,
                'is_balance_low'   => $isBalanceLow,
                'alert'            => null,
                'quality_rating'   => $qualityRating,
                'phone_number'     => $phone?->display_phone_number,
            ],
            'recent_conversations'     => $recent,
            'daily_messages'           => $daily,
        ]);
    });

    // Contacts Module API
    Route::get('/contacts/custom-fields', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'listCustomFields']);
    Route::post('/contacts/custom-fields', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'createCustomField']);
    Route::get('/contacts/duplicates', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'findDuplicates']);
    Route::get('/contacts', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'index']);
    Route::post('/contacts', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'store']);
    Route::post('/contacts/import', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'import']);
    Route::get('/contacts/{id}', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'show']);
    Route::patch('/contacts/{id}', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'update']);
    Route::put('/contacts/{id}', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'update']);
    Route::delete('/contacts/{id}', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'destroy']);
    Route::post('/contacts/{id}/opt-out', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'optOut']);
    Route::post('/contacts/{id}/opt-in', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'optIn']);
    Route::get('/contacts/{id}/timeline', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'timeline']);
    Route::post('/contacts/{id}/tags', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'attachTag']);

    // Tags
    Route::get('/tags', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'listTags']);
    Route::post('/tags', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'createTag']);

    // Segments
    Route::get('/segments', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'listSegments']);
    Route::post('/segments', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'createSegment']);
    Route::get('/segments/{id}/contacts', [\App\Http\Controllers\Api\Tenant\ContactModuleApiController::class, 'resolveSegmentContacts']);

    // Inbox & Conversations (Live Chat API)
    Route::match(['post', 'delete'], '/conversations/clear-all', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'clearAll']);
    Route::get('/inbox', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'index']);
    Route::get('/conversations', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'index']);
    Route::get('/conversations/poll', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'poll'])->middleware('throttle:60,1');
    Route::get('/inbox/conversations', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'index']);
    Route::get('/inbox/conversations/{id}/messages', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'messages']);
    Route::post('/inbox/conversations/{id}/messages', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'sendMessage']);
    Route::get('/conversations/{id}/messages', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'messages']);
    Route::post('/conversations/{id}/messages', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'sendMessage']);
    Route::patch('/conversations/{id}/read', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'markAsRead']);
    Route::patch('/conversations/{id}/status', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'updateStatus']);
    Route::match(['patch', 'post', 'put'], '/conversations/{id}/assign', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'assign']);
    Route::post('/conversations/{id}/tags', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'updateTags']);
    Route::post('/conversations/{id}/notes', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'addNote']);
    
    // Quick Replies
    Route::get('/quick-replies', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'listQuickReplies']);
    Route::post('/quick-replies', [\App\Http\Controllers\Api\Tenant\LiveChatApiController::class, 'createQuickReply']);

    // Legacy conversation helpers
    Route::get('/conversations/{conversation}', [ConversationController::class, 'show']);
    Route::post('/conversations/{conversation}/resolve', [ConversationController::class, 'updateStatus']);
    Route::put('/inbox/conversations/{conversation}/status', [ConversationController::class, 'updateStatus']);
    Route::put('/inbox/conversations/{conversation}/labels', [ConversationController::class, 'updateLabels']);
    Route::post('/conversations/{conversation}/toggle-ai', [ConversationController::class, 'toggleAIMode']);
    Route::post('/conversations/{conversation}/ai-reply', [ConversationController::class, 'generateAIReply']);

    // Templates
    Route::get('/templates', [TemplateController::class, 'index']);
    Route::post('/templates', [TemplateController::class, 'store']);
    Route::post('/templates/sync-meta', [TemplateController::class, 'syncMeta']);
    Route::get('/templates/{template}', [TemplateController::class, 'show']);
    Route::get('/templates/{template}/sync-status', [TemplateController::class, 'syncStatus']);
    Route::match(['put', 'post'], '/templates/{template}', [TemplateController::class, 'update']);
    Route::post('/templates/{template}/submit', [TemplateController::class, 'submit']);
    Route::delete('/templates/{template}', [TemplateController::class, 'destroy']);

    // Broadcasts API
    Route::get('/broadcasts', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'index']);
    Route::post('/broadcasts', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'store']);
    Route::get('/broadcasts/{id}', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'show']);
    Route::post('/broadcasts/{id}/schedule', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'schedule']);
    Route::post('/broadcasts/{id}/send-now', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'sendNow']);
    Route::post('/broadcasts/{id}/pause', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'pause']);
Route::post('/broadcasts/{id}/retry', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'retryFailed']);
Route::delete('/broadcasts/{id}', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'destroy']);

    // Campaigns (Legacy alias)
    Route::get('/campaigns', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'index']);
    Route::post('/campaigns', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'store']);
    Route::get('/campaigns/{campaign}', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'show']);
    Route::post('/campaigns/{campaign}/send', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'sendNow']);
    Route::post('/campaigns/{campaign}/launch', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'sendNow']);
    Route::post('/campaigns/{campaign}/pause', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'pause']);
    Route::post('/campaigns/{campaign}/cancel', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'pause']);
Route::post('/campaigns/{campaign}/retry', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'retryFailed']);
Route::delete('/campaigns/{campaign}', [\App\Http\Controllers\Api\Tenant\BroadcastModuleApiController::class, 'destroy']);

    // Flows
    Route::post('/flows/upload-media', [FlowController::class, 'uploadMedia']);
    Route::post('/flows/fix-schema', [FlowController::class, 'fixSchema']);
    Route::post('/media/upload', [FlowController::class, 'uploadMedia']);
    Route::get('/flows', [FlowController::class, 'index']);
    Route::post('/flows', [FlowController::class, 'store']);
    Route::get('/flows/{flow}', [FlowController::class, 'show']);
    Route::put('/flows/{flow}', [FlowController::class, 'update']);
    Route::patch('/flows/{flow}', [FlowController::class, 'update']);
    Route::post('/flows/{flow}/toggle', [FlowController::class, 'toggle']);
    Route::post('/flows/{flow}/activate', [FlowController::class, 'activate']);
    Route::get('/flows/{flow}/runs', [FlowController::class, 'runs']);
    Route::delete('/flows/{flow}', [FlowController::class, 'destroy']);

    // Team
    Route::get('/team', [TeamController::class, 'index']);
    Route::post('/team', [TeamController::class, 'store']);
    Route::post('/team/invite', [TeamController::class, 'store']);
    Route::put('/team/{user}', [TeamController::class, 'update']);
    Route::patch('/team/{user}', [TeamController::class, 'update']);
    Route::patch('/team/{user}/online-status', [TeamController::class, 'toggleOnlineStatus']);
    Route::delete('/team/{user}', [TeamController::class, 'destroy']);
    Route::get('/assignment-rules', [TeamController::class, 'getAssignmentRules']);
    Route::patch('/assignment-rules', [TeamController::class, 'updateAssignmentRules']);
    Route::put('/assignment-rules', [TeamController::class, 'updateAssignmentRules']);

    // AI Agent
    Route::get('/ai/config', [AIAgentController::class, 'config']);
    Route::put('/ai/config', [AIAgentController::class, 'updateConfig']);
    Route::post('/ai/test', [AIAgentController::class, 'testPrompt']);

    // Analytics
    Route::get('/analytics', [AnalyticsController::class, 'overview']);
    Route::get('/analytics/overview', [AnalyticsController::class, 'overview']);
    Route::get('/analytics/summary', [AnalyticsController::class, 'summary']);
    Route::get('/analytics/agent-performance', [AnalyticsController::class, 'agentPerformance']);
    Route::get('/analytics/broadcast-roi/{broadcast_id}', [AnalyticsController::class, 'broadcastRoi']);
    Route::get('/analytics/messages', [AnalyticsController::class, 'overview']);
    Route::get('/analytics/agents', [AnalyticsController::class, 'agentPerformance']);
    Route::get('/analytics/campaigns', [AnalyticsController::class, 'overview']);

    // Catalog & Commerce
    Route::get('/products', [\App\Http\Controllers\Tenant\CatalogController::class, 'index']);
    Route::post('/products', [\App\Http\Controllers\Tenant\CatalogController::class, 'store']);
    Route::put('/products/{id}', [\App\Http\Controllers\Tenant\CatalogController::class, 'update']);
    Route::patch('/products/{id}', [\App\Http\Controllers\Tenant\CatalogController::class, 'update']);
    Route::delete('/products/{id}', [\App\Http\Controllers\Tenant\CatalogController::class, 'destroy']);
    Route::post('/products/sync-meta-catalog', [\App\Http\Controllers\Tenant\CatalogController::class, 'syncMetaCatalog']);
    Route::get('/orders', [\App\Http\Controllers\Tenant\CatalogController::class, 'orders']);
    Route::get('/orders/{id}', [\App\Http\Controllers\Tenant\CatalogController::class, 'showOrder']);
    Route::patch('/orders/{id}/status', [\App\Http\Controllers\Tenant\CatalogController::class, 'updateOrderStatus']);

    // Billing
    Route::get('/billing', [TenantBillingController::class, 'index']);
    Route::get('/billing/summary', function () {
        $user = auth('web')->user() ?? auth()->user();
        $tenant = $user?->tenant;
        $tenantId = $user?->tenant_id;
        $userEmail = $user?->email ?? $tenant?->email;
        $isAdmin = ($userEmail === config('platform.admin_super_email', '')) && !empty($userEmail);

        $subscription = $tenant?->subscription;

        if ($isAdmin) {
            $plan = \App\Models\Plan::where('slug', 'enterprise')->first()
                 ?? \App\Models\Plan::where('slug', 'professional')->first()
                 ?? \App\Models\Plan::first();

            $isPaid = true;
            $isExpired = false;
            $status = 'active';
            $periodEnd = now()->addYears(5);
            $periodEndIso = $periodEnd->toIso8601String();
            $daysLeft = 1825;
            $validityLabel = 'Active (Enterprise Lifetime / Admin)';
        } else {
            $periodEnd = $subscription?->current_period_end ? \Carbon\Carbon::parse($subscription->current_period_end) : null;
            $isExplicitlyActive = ($tenant && $tenant->status === 'active') || ($subscription && $subscription->status === 'active');
            $isExpired = !$isExplicitlyActive && $subscription && $periodEnd && $periodEnd->isPast();

            if ($isExpired) {
                $isPaid = false;
                $status = 'expired';
                if ($subscription->status !== 'expired') {
                    $subscription->update(['status' => 'expired']);
                }
                if ($tenant && $tenant->status !== 'inactive') {
                    $tenant->update(['status' => 'inactive']);
                }
                $daysLeft = 0;
                $periodEndIso = $periodEnd->toIso8601String();
                $validityLabel = 'Expired on ' . $periodEnd->format('d M Y');
                $plan = $subscription->plan;
            } else {
                $hasActive = (bool) (
                    $isExplicitlyActive ||
                    ($subscription && ($periodEnd === null || $periodEnd->isFuture()))
                );

                $plan = $subscription?->plan 
                     ?? ($subscription?->plan_id ? \App\Models\Plan::find($subscription->plan_id) : null)
                     ?? \App\Models\Plan::where('slug', 'enterprise')->first()
                     ?? \App\Models\Plan::where('slug', 'professional')->first()
                     ?? \App\Models\Plan::first();

                $isPaid = (bool) $hasActive;
                $status = $hasActive ? 'active' : 'unpaid';
                $periodEndIso = ($periodEnd && $periodEnd->isFuture()) ? $periodEnd->toIso8601String() : now()->addYears(2)->toIso8601String();

                if ($periodEnd && $periodEnd->isFuture()) {
                    $daysLeft = max(0, (int) now()->diffInDays($periodEnd, false));
                    $validityLabel = "Active until {$periodEnd->format('d M Y')} (" . ($daysLeft > 0 ? "{$daysLeft} days left" : "Expires today") . ")";
                } else {
                    $daysLeft = 730;
                    $validityLabel = $isPaid ? 'Active Plan (Unlimited Platform Messages)' : 'Subscription Inactive / Unpaid';
                }
            }
        }

        $waba = $tenantId ? \App\Models\WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first() : null;
        $phone = $tenantId ? \App\Models\PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->latest()->first() : null;
        $isMetaConnected = (bool) ($waba && in_array($waba->status, ['active', 'verified']));

        $metaLimitsData = $tenantId ? \App\Http\Controllers\Api\Tenant\MetaSetupApiController::fetchAndSyncMetaLimits($tenantId, false) : [];

        $metaTier = $metaLimitsData['tier'] ?? ($waba?->tier ?? 'TIER_1K');
        $metaLimit = $metaLimitsData['messaging_limit'] ?? 1000;
        $tierLabel = $metaLimitsData['tier_label'] ?? '1,000 Unique Customers / 24 Hours';
        $isUnlimitedMeta = ($metaLimit === -1 || $metaTier === 'TIER_UNLIMITED');

        // Rolling 24-hr contacts
        $uniqueContacts24h = $tenantId ? \App\Models\Message::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('direction', 'outbound')
            ->where('created_at', '>=', now()->subHours(24))
            ->distinct('conversation_id')
            ->count('conversation_id') : 0;

        $monthStart = now()->startOfMonth();
        $messagesUsed = $tenantId ? \App\Models\Message::where('tenant_id', $tenantId)->count() : 0;
        $messagesMonth = $tenantId ? \App\Models\Message::where('tenant_id', $tenantId)->where('created_at', '>=', $monthStart)->count() : 0;
        $monthCost = $tenantId ? (float) \App\Models\Message::where('tenant_id', $tenantId)->where('created_at', '>=', $monthStart)->sum('cost') : 0.0;

        $metaPercent = ($metaLimit > 0 && !$isUnlimitedMeta) ? min(round(($uniqueContacts24h / $metaLimit) * 100), 100) : 0;

        $planQuota = $plan ? (int)($plan->message_quota ?? -1) : -1;
        $isPlanUnlimited = ($planQuota <= 0);
        $planMessagesRemaining = $isPlanUnlimited ? 'Unlimited' : max(0, $planQuota - $messagesMonth);
        $planPercent = (!$isPlanUnlimited && $planQuota > 0) ? min(round(($messagesMonth / $planQuota) * 100), 100) : 0;
        $cardAdded = $isMetaConnected ? ($waba?->payment_method_status === 'attached' || $waba?->payment_method_status === 'active') : false;

        return response()->json([
            'plan'                    => $plan,
            'status'                  => $status,
            'is_paid'                 => $isPaid,
            'is_expired'              => $isExpired,
            'trial_ends_at'           => null,
            'current_period_end'      => $periodEndIso,
            'days_left'               => $daysLeft,
            'validity_label'          => $validityLabel,
            // Monthly CRM Plan Limits
            'plan_message_quota'      => $planQuota,
            'plan_messages_used'      => $messagesMonth,
            'plan_messages_remaining' => $planMessagesRemaining,
            'plan_usage_percent'      => $planPercent,
            'crm_unlimited'           => $isPlanUnlimited,
            // Rolling 24-hr & Meta Limits
            'messages_used'           => $uniqueContacts24h,
            'messages_this_month'     => $messagesMonth,
            'message_quota'           => $isUnlimitedMeta ? 'Unlimited' : $metaLimit,
            'usage_percent'           => $metaPercent,
            'meta_tier'               => $metaTier,
            'meta_tier_label'         => $tierLabel,
            'meta_payment_card_added' => $cardAdded,
            'max_agents'              => $isPaid ? ($plan?->max_agents ?? 2) : 1,
            'max_waba'                => $isPaid ? ($plan?->max_waba ?? 1) : 0,
            'max_contacts'            => $isPaid ? ($plan?->max_contacts ?? 2000) : 0,
            'max_campaigns'           => $isPaid ? ($plan?->max_campaigns ?? 10) : 0,
            'month_spend'             => $monthCost,
            'meta_connected'          => $isMetaConnected,
            'meta_messaging_limits'   => array_merge($metaLimitsData, [
                'connected'    => $isMetaConnected,
                'used_24h'     => $uniqueContacts24h,
                'percent'      => $metaPercent,
                'is_unlimited' => $isUnlimitedMeta,
                'phone_number' => $phone?->display_phone_number,
                'card_added'   => $cardAdded,
            ]),
            'features'              => [
                'broadcast' => $isPaid,
                'flows'     => $isPaid && in_array($plan?->slug, ['professional', 'enterprise']),
                'ai_agent'  => $isPaid && in_array($plan?->slug, ['professional', 'enterprise']),
                'templates' => $isPaid,
            ],
        ]);
    });
    Route::get('/billing/plans', function () {
        return response()->json(\App\Models\Plan::where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('price_monthly')
            ->get()
            ->map(function ($plan) {
                return [
                    'id'             => $plan->id,
                    'name'           => $plan->name,
                    'slug'           => $plan->slug,
                    'description'    => $plan->description,
                    'badge'          => $plan->badge,
                    'cta_text'       => $plan->cta_text,
                    'price'          => (float) ($plan->price_monthly ?? 0),
                    'price_monthly'  => (float) ($plan->price_monthly ?? 0),
                    'price_yearly'   => (float) ($plan->price_yearly ?? 0),
                    'message_quota'  => (int) ($plan->message_quota ?? 0),
                    'max_agents'     => $plan->max_agents,
                    'max_waba'       => $plan->max_waba,
                    'max_contacts'   => $plan->max_contacts,
                    'max_campaigns'  => $plan->max_campaigns,
                    'features'       => is_array($plan->features) ? $plan->features : (is_string($plan->features) ? json_decode($plan->features, true) : []),
                    'is_active'      => (bool) $plan->is_active,
                ];
            }));
    });
    Route::get('/billing/usage', [\App\Http\Controllers\Tenant\BillingController::class, 'usage']);
    Route::get('/billing/invoices', [\App\Http\Controllers\Tenant\BillingController::class, 'invoices']);
    Route::get('/billing/invoices/{id}/download', [\App\Http\Controllers\Tenant\BillingController::class, 'download']);
    Route::get('/billing/invoices/{id}/pdf', [\App\Http\Controllers\Tenant\BillingController::class, 'download']);
    Route::post('/billing/subscribe', [\App\Http\Controllers\Tenant\BillingController::class, 'subscribe']);
    Route::post('/billing/activate', [\App\Http\Controllers\Tenant\BillingController::class, 'activatePlan']);
    Route::post('/billing/verify', [\App\Http\Controllers\Tenant\BillingController::class, 'verifyPayment']);
    Route::post('/billing/cancel', [\App\Http\Controllers\Tenant\BillingController::class, 'cancel']);
    Route::get('/billing/checkout/{slug}', [\App\Http\Controllers\Tenant\BillingController::class, 'checkout']);

    // Settings
    Route::get('/settings', function () {
        $user = auth('web')->user() ?? auth()->user();
        $tenant = $user?->tenant;
        return response()->json([
            'business_name' => $tenant?->name ?? 'WhatsApp CRM',
            'email'         => $user?->email ?? '',
            'timezone'      => $tenant?->timezone ?? 'Asia/Kolkata',
            'language'      => 'en',
            'signature'     => '-- Sent via WhatsApp CRM',
            'auto_assign'   => true,
        ]);
    });
    Route::put('/settings', function (\Illuminate\Http\Request $request) {
        $user = auth('web')->user() ?? auth()->user();
        if ($user && $user->tenant) {
            $user->tenant->update([
                'name'     => $request->input('business_name', $user->tenant->name),
                'timezone' => $request->input('timezone', $user->tenant->timezone),
            ]);
        }
        return response()->json(['message' => 'Settings updated successfully.']);
    });
    Route::get('/settings/compliance', function () {
        $user = auth('web')->user() ?? auth()->user();
        $tenantId = $user?->tenant_id ?? 1;
        $data = \Illuminate\Support\Facades\Cache::get("tenant_{$tenantId}_compliance", [
            'opt_in_policy'       => 'explicit',
            'data_retention_days' => 90,
            'export_policy'       => 'manual',
        ]);
        return response()->json($data);
    });
    Route::put('/settings/compliance', function (\Illuminate\Http\Request $request) {
        $user = auth('web')->user() ?? auth()->user();
        $tenantId = $user?->tenant_id ?? 1;
        $validated = $request->validate([
            'opt_in_policy'       => 'nullable|string',
            'data_retention_days' => 'nullable|integer',
            'export_policy'       => 'nullable|string',
        ]);
        $current = \Illuminate\Support\Facades\Cache::get("tenant_{$tenantId}_compliance", [
            'opt_in_policy'       => 'explicit',
            'data_retention_days' => 90,
            'export_policy'       => 'manual',
        ]);
        $updated = array_merge($current, array_filter($validated, fn($v) => !is_null($v)));
        \Illuminate\Support\Facades\Cache::forever("tenant_{$tenantId}_compliance", $updated);
        return response()->json([
            'success' => true,
            'message' => 'Compliance settings saved successfully.',
            'data'    => $updated,
        ]);
    });

    // Meta Setup
    Route::get('/settings/meta/status', [MetaSetupApiController::class, 'status']);
    Route::get('/settings/whatsapp', [MetaSetupApiController::class, 'status']);
    Route::post('/settings/meta/sync-system', [MetaSetupApiController::class, 'syncSystem']);
    Route::post('/settings/meta/sync-limits', [MetaSetupApiController::class, 'syncLimits']);
    Route::post('/settings/meta/manual', [MetaSetupApiController::class, 'manualConnect']);
    Route::post('/settings/meta/disconnect', [MetaSetupApiController::class, 'disconnect']);
    Route::post('/meta/embedded-signup', [MetaSetupApiController::class, 'exchangeToken']);

    // AI Agent
    Route::get('/ai-agent', [AIAgentController::class, 'config']);
    Route::get('/ai-agent/config', [AIAgentController::class, 'config']);
    Route::put('/ai-agent', [AIAgentController::class, 'updateConfig']);
    Route::put('/ai-agent/config', [AIAgentController::class, 'updateConfig']);
    Route::patch('/ai-agent/config', [AIAgentController::class, 'updateConfig']);
    Route::post('/ai-agent/knowledge-base', [AIAgentController::class, 'uploadKnowledge']);
    Route::get('/ai/config', [AIAgentController::class, 'config']);
    Route::put('/ai/config', [AIAgentController::class, 'updateConfig']);
};

// Direct /api/* routes
Route::middleware($tenantMiddleware)->group($registerTenantRoutes);

// Prefixed /api/tenant/* routes
Route::middleware($tenantMiddleware)->prefix('tenant')->group($registerTenantRoutes);