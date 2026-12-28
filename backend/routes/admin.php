<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Admin\Auth\AdminLoginController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\TenantController;
use App\Http\Controllers\Admin\BillingController;
use App\Http\Controllers\Admin\MessageMonitorController;
use App\Http\Controllers\Admin\SystemHealthController;
use App\Http\Controllers\Admin\SecurityController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\SupportController;

// -------------------------------
// SUPER ADMIN AUTH
// -------------------------------
Route::get('/admin/login', [AdminLoginController::class, 'show'])->name('admin.login');
Route::post('/admin/login', [AdminLoginController::class, 'login'])->name('admin.login.post');
Route::match(['get', 'post'], '/admin/logout', [AdminLoginController::class, 'logout'])->name('admin.logout');

// -------------------------------
// SUPER ADMIN PANEL (auth:admin)
// -------------------------------
Route::middleware(['auth:admin'])->prefix('admin')->name('admin.')->group(function () {
    // Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Tenants
    Route::get('/tenants', [TenantController::class, 'index'])->name('tenants.index');
    Route::get('/tenants/{tenant}/users', [TenantController::class, 'users'])->name('tenants.users');
    Route::get('/tenants/{tenant}/contacts', [TenantController::class, 'contacts'])->name('tenants.contacts');
    Route::get('/tenants/{tenant}/conversations', [TenantController::class, 'conversations'])->name('tenants.conversations');
    Route::get('/tenants/{tenant}/conversations/{conversation}', [TenantController::class, 'conversationMessages'])->name('tenants.conversations.messages');
    Route::post('/tenants', [TenantController::class, 'store'])->name('tenants.store');
    Route::get('/tenants/{tenant}', [TenantController::class, 'show'])->name('tenants.show');
    Route::put('/tenants/{tenant}', [TenantController::class, 'update'])->name('tenants.update');
    Route::delete('/tenants/{tenant}', [TenantController::class, 'destroy'])->name('tenants.destroy');
    Route::delete('/tenants', [TenantController::class, 'destroyAll'])->name('tenants.destroy-all');
    Route::post('/tenants/{tenant}/suspend', [TenantController::class, 'suspend'])->name('tenants.suspend');
    Route::post('/tenants/{tenant}/activate', [TenantController::class, 'activate'])->name('tenants.activate');
    Route::post('/tenants/{tenant}/impersonate', [TenantController::class, 'impersonate'])->name('tenants.impersonate');

    // Users (all tenants)
    Route::get('/users', [TenantController::class, 'allUsers'])->name('users.index');
    Route::delete('/users/{id}', [TenantController::class, 'destroyUser'])->name('users.destroy');
    Route::delete('/users', [TenantController::class, 'destroyAllUsers'])->name('users.destroy-all');

    // Billing
    Route::get('/billing/revenue', [BillingController::class, 'revenue'])->name('billing.revenue');
    Route::get('/billing/plans', [BillingController::class, 'plans'])->name('billing.plans');
    Route::post('/billing/plans', [BillingController::class, 'storePlan'])->name('billing.plans.store');
    Route::put('/billing/plans/{plan}', [BillingController::class, 'updatePlan'])->name('billing.plans.update');
    Route::delete('/billing/plans/{plan}', [BillingController::class, 'destroyPlan'])->name('billing.plans.destroy');
    Route::get('/billing/subscriptions', [BillingController::class, 'subscriptions'])->name('billing.subscriptions');
    Route::get('/billing/invoices', [BillingController::class, 'invoices'])->name('billing.invoices');
    Route::get('/billing/profile-changes', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'index'])->name('billing.profile-changes');
    Route::get('/profile-changes', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'index'])->name('profile-changes.index');
    Route::get('/profile-changes/{id}/receipt', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'downloadReceipt'])->name('profile-changes.receipt');
    Route::post('/profile-changes/{id}/resend-receipt', [\App\Http\Controllers\Admin\WhatsAppProfileAdminController::class, 'resendReceipt'])->name('profile-changes.resend-receipt');

    // Message monitoring
    Route::get('/messages/live', [MessageMonitorController::class, 'live'])->name('messages.live');
    Route::get('/messages/health', [MessageMonitorController::class, 'health'])->name('messages.health');
    Route::get('/messages/usage', [MessageMonitorController::class, 'usage'])->name('messages.usage');

    // System health
    Route::get('/system/health', [SystemHealthController::class, 'health'])->name('system.health');
    Route::get('/system/metrics', [SystemHealthController::class, 'metrics'])->name('system.metrics');

    // Security
    Route::get('/security/audit-log', [SecurityController::class, 'auditLog'])->name('security.audit');
    Route::delete('/security/audit-log', [SecurityController::class, 'clearAuditLog'])->name('security.audit.clear');
    Route::get('/security/abuse', [SecurityController::class, 'abuseDetection'])->name('security.abuse');
    Route::delete('/security/abuse', [SecurityController::class, 'clearAbuseScores'])->name('security.abuse.clear');
    Route::get('/security/login-history', [SecurityController::class, 'loginHistory'])->name('security.login-history');
    Route::get('/security/admins', [SecurityController::class, 'admins'])->name('security.admins');
    Route::post('/security/admins', [SecurityController::class, 'storeAdmin'])->name('security.admins.store');
    Route::put('/security/admins/{admin}', [SecurityController::class, 'updateAdmin'])->name('security.admins.update');

    // Support tools
    Route::get('/support/search', [SupportController::class, 'globalSearch'])->name('support.search');
    Route::get('/support/impersonation-log', [SupportController::class, 'impersonationLog'])->name('support.impersonation-log');
    Route::delete('/support/impersonation-log', [SupportController::class, 'clearImpersonationLog'])->name('support.impersonation-log.clear');

    // Settings
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings.index');
    Route::post('/settings', [SettingsController::class, 'update'])->name('settings.update');
    Route::post('/settings/test-keys', [SettingsController::class, 'testApiKeys'])->name('settings.test-keys');
    Route::get('/settings/feature-flags', [SettingsController::class, 'featureFlags'])->name('settings.feature-flags');
    // Route::put('/settings/feature-flags/{flag}', [SettingsController::class, 'updateFeatureFlag'])->name('settings.feature-flags.update');
    Route::get('/settings/announcements', [SettingsController::class, 'announcements'])->name('settings.announcements');
    Route::post('/settings/announcements', [SettingsController::class, 'storeAnnouncement'])->name('settings.announcements.store');
    Route::delete('/settings/announcements/{id}', [SettingsController::class, 'destroyAnnouncement'])->name('settings.announcements.destroy');
    Route::delete('/settings/announcements', [SettingsController::class, 'destroyAllAnnouncements'])->name('settings.announcements.destroy-all');
});