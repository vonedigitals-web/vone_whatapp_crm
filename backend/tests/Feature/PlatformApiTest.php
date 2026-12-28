<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Admin;
use App\Models\Plan;
use Illuminate\Support\Facades\Hash;

class PlatformApiTest extends TestCase
{
    protected Tenant $tenant;
    protected User $user;
    protected string $tenantToken;
    protected Admin $admin;
    protected string $adminToken;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Get or create test plan
        $plan = Plan::firstOrCreate(
            ['slug' => 'starter'],
            [
                'name' => 'Starter Plan',
                'price_monthly' => 999,
                'price_yearly' => 9999,
                'message_quota' => 2000,
                'max_agents' => 3,
                'max_waba' => 1,
                'max_contacts' => 1000,
                'is_active' => true,
            ]
        );

        // 2. Get or create test tenant
        $this->tenant = Tenant::firstOrCreate(
            ['slug' => 'test-workspace'],
            [
                'name' => 'Test Company',
                'business_name' => 'Test Company',
                'email' => 'testcompany@example.com',
                'password_hash' => Hash::make('password'),
                'status' => 'active',
                'plan_id' => $plan->id,
            ]
        );

        // 3. Get or create test tenant user
        $this->user = User::withoutGlobalScopes()->firstOrCreate(
            ['email' => 'testuser@example.com'],
            [
                'tenant_id' => $this->tenant->id,
                'name' => 'Test Agent',
                'password_hash' => Hash::make('password'),
                'role' => 'admin',
                'is_online' => true,
            ]
        );

        $this->tenantToken = $this->user->createToken('test_token')->plainTextToken;

        // 4. Get or create test super admin
        $this->admin = Admin::firstOrCreate(
            ['email' => 'admin@vonedigitals.com'],
            [
                'name' => 'Super Admin',
                'password_hash' => Hash::make('password'),
                'role' => 'owner',
                'is_active' => true,
            ]
        );

        $this->adminToken = $this->admin->createToken('admin_token', ['admin'])->plainTextToken;
    }

    /**
     * Test 1: Public Health & Plans Endpoints
     */
    public function test_public_health_and_plans_endpoints(): void
    {
        $response = $this->getJson('/api/health');
        $response->assertStatus(200)
                 ->assertJsonPath('status', 'ok');

        $plansRes = $this->getJson('/api/plans');
        $plansRes->assertStatus(200)
                 ->assertJsonStructure([
                     '*' => ['id', 'name', 'slug', 'price_monthly', 'message_quota']
                 ]);
    }

    /**
     * Test 2: Web Cron Scheduler & Queue Endpoint
     */
    public function test_web_cron_endpoint(): void
    {
        $response = $this->getJson('/api/cron/run?secret=vone_cron_secret_2026');
        $response->assertStatus(200)
                 ->assertJsonPath('success', true);
    }

    /**
     * Test 3: Super Admin Platform Settings & Meta Rates
     */
    public function test_super_admin_platform_settings(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->admin, ['admin']);

        $response = $this->getJson('/api/admin/platform-settings');

        $response->assertStatus(200)
                 ->assertJsonStructure([
                     'data' => [
                         'app_name',
                         'meta_rates' => [
                             'currency',
                             'marketing_rate',
                             'utility_rate',
                             'service_rate',
                             'auth_rate',
                             'markup_percent'
                         ],
                         'api_keys' => [
                             'meta_app_id',
                             'groq_api_key'
                         ]
                     ]
                 ]);
    }

    /**
     * Test 4: Super Admin Live API Keys Diagnostic
     */
    public function test_super_admin_test_keys_diagnostic(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->admin, ['admin']);

        $response = $this->postJson('/api/admin/platform-settings/test-keys');

        $response->assertStatus(200)
                 ->assertJsonPath('success', true)
                 ->assertJsonStructure([
                     'data' => [
                         'meta' => ['service', 'status'],
                         'groq' => ['service', 'status']
                     ]
                 ]);
    }

    /**
     * Test 5: Tenant Live Chat Inbox & Conversations
     */
    public function test_tenant_inbox_and_conversations(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/inbox');

        $response->assertStatus(200)
                 ->assertJsonStructure(['data']);
    }

    /**
     * Test 6: Tenant Contacts, Tags & Custom Fields
     */
    public function test_tenant_contacts_module(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/contacts');
        $response->assertStatus(200);

        $tagsRes = $this->getJson('/api/tags');
        $tagsRes->assertStatus(200);

        $fieldsRes = $this->getJson('/api/contacts/custom-fields');
        $fieldsRes->assertStatus(200);
    }

    /**
     * Test 7: WhatsApp Templates Module
     */
    public function test_tenant_templates_module(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/templates');

        $response->assertStatus(200);
    }

    /**
     * Test 8: Broadcasts / Campaigns Module
     */
    public function test_tenant_broadcasts_module(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/broadcasts');

        $response->assertStatus(200);
    }

    /**
     * Test 9: Automation Flows Module
     */
    public function test_tenant_flows_module(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/flows');

        $response->assertStatus(200);
    }

    /**
     * Test 10: AI Agent Engine Configuration
     */
    public function test_tenant_ai_agent_config(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/ai-agent/config');

        $response->assertStatus(200);
    }

    /**
     * Test 11: Analytics & Metrics Dashboard
     */
    public function test_tenant_analytics_overview(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/analytics/overview');

        $response->assertStatus(200);
    }

    /**
     * Test 12: Catalog Products & Orders Module
     */
    public function test_tenant_catalog_and_orders(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $prodRes = $this->getJson('/api/products');
        $prodRes->assertStatus(200);

        $orderRes = $this->getJson('/api/orders');
        $orderRes->assertStatus(200);
    }

    /**
     * Test 13: Team Members & Assignment Rules
     */
    public function test_tenant_team_and_assignment_rules(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $teamRes = $this->getJson('/api/team');
        $teamRes->assertStatus(200);

        $rulesRes = $this->getJson('/api/assignment-rules');
        $rulesRes->assertStatus(200);
    }

    /**
     * Test 14: Billing, Subscriptions & Quota Summary
     */
    public function test_tenant_billing_summary_and_usage(): void
    {
        \Laravel\Sanctum\Sanctum::actingAs($this->user);

        $summaryRes = $this->getJson('/api/billing/summary');
        $summaryRes->assertStatus(200)
                   ->assertJsonStructure([
                       'plan',
                       'status',
                       'messages_used',
                       'message_quota'
                   ]);

        $usageRes = $this->getJson('/api/billing/usage');
        $usageRes->assertStatus(200);
    }
}
