<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Tenant\Auth\TenantLoginController;
use App\Http\Controllers\Tenant\DashboardController;
use App\Http\Controllers\Tenant\MetaSetupController;
use App\Http\Controllers\Tenant\InboxController;
use App\Http\Controllers\Tenant\ConversationController;
use App\Http\Controllers\Tenant\ContactController;
use App\Http\Controllers\Tenant\TemplateController;
use App\Http\Controllers\Tenant\CampaignController;
use App\Http\Controllers\Tenant\FlowController;
use App\Http\Controllers\Tenant\AIAgentController;
use App\Http\Controllers\Tenant\AnalyticsController;
use App\Http\Controllers\Tenant\TeamController;
use App\Http\Controllers\Tenant\BillingController;
use App\Http\Controllers\Tenant\SettingsController;

// -------------------------------
// TENANT AUTH
// -------------------------------
Route::get('/login', [TenantLoginController::class, 'show'])->name('login');
Route::post('/login', [TenantLoginController::class, 'login'])->name('login.post');
Route::post('/register', [\App\Http\Controllers\Tenant\Auth\TenantRegisterController::class, 'register'])->name('register.post');
Route::match(['get', 'post'], '/logout', [TenantLoginController::class, 'logout'])->name('logout');

// -------------------------------
// TENANT PANEL (auth:web)
// -------------------------------
Route::middleware('auth:web')->name('tenant.')->group(function () {
    // Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Meta setup wizard
    Route::get('/setup', [MetaSetupController::class, 'index'])->name('setup.index');
    Route::post('/setup/embedded-signup', [MetaSetupController::class, 'embeddedSignup'])->name('setup.embedded-signup');
    Route::post('/setup/configure-webhook', [MetaSetupController::class, 'configureWebhook'])->name('setup.configure-webhook');
    Route::get('/setup/verification', [MetaSetupController::class, 'verificationStatus'])->name('setup.verification');

    // Inbox
    Route::get('/inbox', [InboxController::class, 'index'])->name('inbox.index');
    Route::get('/inbox/conversations/{conversation}', [ConversationController::class, 'show'])->name('inbox.show');
    Route::post('/inbox/conversations/{conversation}/messages', [ConversationController::class, 'sendMessage'])->name('inbox.sendMessage');
    Route::post('/inbox/conversations/{conversation}/notes', [ConversationController::class, 'addNote'])->name('inbox.addNote');
    Route::put('/inbox/conversations/{conversation}/assign', [ConversationController::class, 'assign'])->name('inbox.assign');
    Route::put('/inbox/conversations/{conversation}/status', [ConversationController::class, 'updateStatus'])->name('inbox.updateStatus');
    Route::put('/inbox/conversations/{conversation}/labels', [ConversationController::class, 'updateLabels'])->name('inbox.updateLabels');

    // Contacts / CRM
    Route::get('/contacts', [ContactController::class, 'index'])->name('contacts.index');
    Route::get('/contacts/export', [ContactController::class, 'export'])->name('contacts.export');
    Route::get('/contacts/{contact}', [ContactController::class, 'show'])->name('contacts.show');
    Route::post('/contacts', [ContactController::class, 'store'])->name('contacts.store');
    Route::post('/contacts/import', [ContactController::class, 'import'])->name('contacts.import');
    Route::put('/contacts/{contact}', [ContactController::class, 'update'])->name('contacts.update');
    Route::delete('/contacts/{contact}', [ContactController::class, 'destroy'])->name('contacts.destroy');

    // Templates
    Route::get('/templates', [TemplateController::class, 'index'])->name('templates.index');
    Route::post('/templates', [TemplateController::class, 'store'])->name('templates.store');
    Route::put('/templates/{template}', [TemplateController::class, 'update'])->name('templates.update');
    Route::post('/templates/{template}/submit', [TemplateController::class, 'submit'])->name('templates.submit');
    Route::delete('/templates/{template}', [TemplateController::class, 'destroy'])->name('templates.destroy');

    // Campaigns
    Route::get('/campaigns', [CampaignController::class, 'index'])->name('campaigns.index');
    Route::get('/campaigns/{campaign}', [CampaignController::class, 'show'])->name('campaigns.show');
    Route::post('/campaigns', [CampaignController::class, 'store'])->name('campaigns.store');
    Route::post('/campaigns/{campaign}/send', [CampaignController::class, 'send'])->name('campaigns.send');
    Route::post('/campaigns/{campaign}/pause', [CampaignController::class, 'pause'])->name('campaigns.pause');

    // Flows (no-code automation)
    Route::post('/flows/upload-media', [FlowController::class, 'uploadMedia'])->name('flows.upload-media');
    Route::get('/flows', [FlowController::class, 'index'])->name('flows.index');
    Route::get('/flows/{flow}', [FlowController::class, 'show'])->name('flows.show');
    Route::post('/flows', [FlowController::class, 'store'])->name('flows.store');
    Route::put('/flows/{flow}', [FlowController::class, 'update'])->name('flows.update');
    Route::post('/flows/{flow}/activate', [FlowController::class, 'activate'])->name('flows.activate');
    Route::delete('/flows/{flow}', [FlowController::class, 'destroy'])->name('flows.destroy');

    // AI Agent
    Route::get('/ai-agent', [AIAgentController::class, 'config'])->name('ai.config');
    Route::put('/ai-agent', [AIAgentController::class, 'updateConfig'])->name('ai.update');
    // Route::post('/ai-agent/knowledge-base', [AIAgentController::class, 'uploadKnowledge'])->name('ai.knowledge');

    // Analytics
    Route::get('/analytics', [AnalyticsController::class, 'dashboard'])->name('analytics.dashboard');
    Route::get('/analytics/messages', [AnalyticsController::class, 'messages'])->name('analytics.messages');
    Route::get('/analytics/agents', [AnalyticsController::class, 'agents'])->name('analytics.agents');
    Route::get('/analytics/campaigns', [AnalyticsController::class, 'campaigns'])->name('analytics.campaigns');

    // Team
    Route::get('/team', [TeamController::class, 'index'])->name('team.index');
    Route::post('/team', [TeamController::class, 'store'])->name('team.store');
    Route::put('/team/{user}', [TeamController::class, 'update'])->name('team.update');
    Route::delete('/team/{user}', [TeamController::class, 'destroy'])->name('team.destroy');

    // Billing
    Route::get('/billing', [BillingController::class, 'index'])->name('billing.index');
    Route::get('/billing/summary', [BillingController::class, 'index'])->name('billing.summary');
    Route::post('/billing/subscribe', [BillingController::class, 'subscribe'])->name('billing.subscribe');
    Route::get('/billing/checkout/{slug}', [BillingController::class, 'checkout'])->name('billing.checkout');
    Route::post('/billing/verify', [BillingController::class, 'verifyPayment'])->name('billing.verify');
    Route::get('/billing/invoices', [BillingController::class, 'invoices'])->name('billing.invoices');

    // Settings
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings.index');
    // Route::put('/settings/profile', [SettingsController::class, 'updateProfile'])->name('settings.profile');
    // Route::put('/settings/password', [SettingsController::class, 'updatePassword'])->name('settings.password');
    // Route::post('/settings/integrations/webhook-out', [SettingsController::class, 'configureWebhookOut'])->name('settings.webhook-out');
});