<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Plan;
use App\Models\Contact;
use App\Models\Product;
use Laravel\Sanctum\Sanctum;
use Illuminate\Support\Facades\Hash;

class MultiTenantIsolationTest extends TestCase
{
    protected Tenant $tenantA;
    protected User $userA;

    protected Tenant $tenantB;
    protected User $userB;

    protected Contact $contactA;
    protected Contact $contactB;

    protected function setUp(): void
    {
        parent::setUp();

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

        // 1. Create Tenant A & User A
        $this->tenantA = Tenant::firstOrCreate(
            ['slug' => 'tenant-alpha-corp'],
            [
                'name' => 'Alpha Corp',
                'business_name' => 'Alpha Corp',
                'email' => 'alpha@example.com',
                'password_hash' => Hash::make('secret123'),
                'status' => 'active',
                'plan_id' => $plan->id,
            ]
        );

        $this->userA = User::withoutGlobalScopes()->firstOrCreate(
            ['email' => 'admin@alphacorp.com'],
            [
                'tenant_id' => $this->tenantA->id,
                'name' => 'Agent Alpha',
                'password_hash' => Hash::make('secret123'),
                'role' => 'admin',
                'is_online' => true,
            ]
        );

        // 2. Create Tenant B & User B
        $this->tenantB = Tenant::firstOrCreate(
            ['slug' => 'tenant-beta-industries'],
            [
                'name' => 'Beta Industries',
                'business_name' => 'Beta Industries',
                'email' => 'beta@example.com',
                'password_hash' => Hash::make('secret123'),
                'status' => 'active',
                'plan_id' => $plan->id,
            ]
        );

        $this->userB = User::withoutGlobalScopes()->firstOrCreate(
            ['email' => 'admin@betaindustries.com'],
            [
                'tenant_id' => $this->tenantB->id,
                'name' => 'Agent Beta',
                'password_hash' => Hash::make('secret123'),
                'role' => 'admin',
                'is_online' => true,
            ]
        );

        // 3. Create Tenant A Specific Data
        $this->contactA = Contact::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'phone' => '+919999900001'],
            [
                'name' => 'Alpha Contact',
                'opt_in_status' => 'opted_in',
            ]
        );

        Product::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'name' => 'Alpha Product Widget'],
            [
                'sku' => 'ALPHA-WIDGET-01',
                'price' => 499.00,
                'is_active' => true,
            ]
        );

        // 4. Create Tenant B Specific Data
        $this->contactB = Contact::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'phone' => '+919999900002'],
            [
                'name' => 'Beta Secret VIP',
                'opt_in_status' => 'opted_in',
            ]
        );

        Product::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'name' => 'Beta Classified Widget'],
            [
                'sku' => 'BETA-SECRET-02',
                'price' => 899.00,
                'is_active' => true,
            ]
        );
    }

    /**
     * Test 1: Contact List Multi-Tenant Isolation
     */
    public function test_tenant_a_cannot_see_tenant_b_contacts(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->getJson('/api/contacts');

        $response->assertStatus(200);

        // Verify Tenant A sees their own contact
        $response->assertSee('Alpha Contact');

        // Verify Tenant A NEVER sees Tenant B's contact
        $response->assertDontSee('Beta Secret VIP');
        $response->assertDontSee('+919999900002');
    }

    /**
     * Test 2: Cross-Tenant Direct ID Contact Access Prevention
     */
    public function test_tenant_a_cannot_access_tenant_b_contact_by_direct_id(): void
    {
        Sanctum::actingAs($this->userA);

        // Tenant A attempting to access Tenant B's contact directly by ID
        $response = $this->getJson('/api/contacts/' . $this->contactB->id);

        // Must return 404 Not Found (tenant scoped)
        $response->assertStatus(404);
    }

    /**
     * Test 3: Catalog & Products Multi-Tenant Isolation
     */
    public function test_tenant_a_cannot_see_tenant_b_products(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->getJson('/api/products');

        $response->assertStatus(200);
        $response->assertSee('Alpha Product Widget');
        $response->assertDontSee('Beta Classified Widget');
    }

    /**
     * Test 4: Team Members Multi-Tenant Isolation
     */
    public function test_tenant_a_cannot_see_tenant_b_team_members(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->getJson('/api/team');

        $response->assertStatus(200);
        $response->assertSee('Agent Alpha');
        $response->assertDontSee('Agent Beta');
        $response->assertDontSee('admin@betaindustries.com');
    }

    /**
     * Test 5: Reverse Isolation (Tenant B cannot see Tenant A data)
     */
    public function test_tenant_b_cannot_see_tenant_a_data(): void
    {
        Sanctum::actingAs($this->userB);

        $contactsRes = $this->getJson('/api/contacts');

        $contactsRes->assertStatus(200);
        $contactsRes->assertSee('Beta Secret VIP');
        $contactsRes->assertDontSee('Alpha Contact');

        $prodRes = $this->getJson('/api/products');

        $prodRes->assertStatus(200);
        $prodRes->assertSee('Beta Classified Widget');
        $prodRes->assertDontSee('Alpha Product Widget');
    }
}
