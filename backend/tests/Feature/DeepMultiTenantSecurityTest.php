<?php

namespace Tests\Feature;

use Tests\TestCase;
use App\Models\Tenant;
use App\Models\User;
use App\Models\Plan;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Template;
use App\Models\Product;
use App\Models\Flow;
use App\Models\WABA;
use App\Models\PhoneNumber;
use Laravel\Sanctum\Sanctum;
use Illuminate\Support\Facades\Hash;

class DeepMultiTenantSecurityTest extends TestCase
{
    protected Tenant $tenantA;
    protected User $userA;
    protected WABA $wabaA;
    protected PhoneNumber $phoneA;
    protected Contact $contactA;
    protected Conversation $convA;
    protected Template $templateA;
    protected Flow $flowA;

    protected Tenant $tenantB;
    protected User $userB;
    protected WABA $wabaB;
    protected PhoneNumber $phoneB;
    protected Contact $contactB;
    protected Conversation $convB;
    protected Template $templateB;
    protected Flow $flowB;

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

        // 1. Tenant A & User A
        $this->tenantA = Tenant::firstOrCreate(
            ['slug' => 'deep-test-tenant-a'],
            [
                'name' => 'Deep Test Company A',
                'business_name' => 'Deep Test Company A',
                'email' => 'deep_a@example.com',
                'password_hash' => Hash::make('secret123'),
                'status' => 'active',
                'plan_id' => $plan->id,
            ]
        );

        $this->userA = User::withoutGlobalScopes()->firstOrCreate(
            ['email' => 'deep_agent_a@example.com'],
            [
                'tenant_id' => $this->tenantA->id,
                'name' => 'Agent Alpha Deep',
                'password_hash' => Hash::make('secret123'),
                'role' => 'admin',
                'is_online' => true,
            ]
        );

        $this->wabaA = WABA::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'waba_id' => 'WABA_A_12345'],
            [
                'business_name' => 'Alpha WhatsApp Account',
                'status' => 'active',
                'verification_status' => 'verified',
            ]
        );

        $this->phoneA = PhoneNumber::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'phone_number_id' => 'PHONE_A_123'],
            [
                'waba_id' => $this->wabaA->id,
                'display_phone_number' => '+919999900001',
                'status' => 'verified',
                'is_primary' => true,
            ]
        );

        // 2. Tenant B & User B
        $this->tenantB = Tenant::firstOrCreate(
            ['slug' => 'deep-test-tenant-b'],
            [
                'name' => 'Deep Test Company B',
                'business_name' => 'Deep Test Company B',
                'email' => 'deep_b@example.com',
                'password_hash' => Hash::make('secret123'),
                'status' => 'active',
                'plan_id' => $plan->id,
            ]
        );

        $this->userB = User::withoutGlobalScopes()->firstOrCreate(
            ['email' => 'deep_agent_b@example.com'],
            [
                'tenant_id' => $this->tenantB->id,
                'name' => 'Agent Beta Deep',
                'password_hash' => Hash::make('secret123'),
                'role' => 'admin',
                'is_online' => true,
            ]
        );

        $this->wabaB = WABA::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'waba_id' => 'WABA_B_SECRET_99999'],
            [
                'business_name' => 'Beta Top Secret WhatsApp Account',
                'status' => 'active',
                'verification_status' => 'verified',
            ]
        );

        $this->phoneB = PhoneNumber::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'phone_number_id' => 'PHONE_B_456'],
            [
                'waba_id' => $this->wabaB->id,
                'display_phone_number' => '+919999900002',
                'status' => 'verified',
                'is_primary' => true,
            ]
        );

        // 3. Contacts
        $this->contactA = Contact::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'phone' => '+918888800001'],
            ['name' => 'Alpha Deep Client', 'opt_in_status' => 'opted_in']
        );

        $this->contactB = Contact::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'phone' => '+918888800002'],
            ['name' => 'Beta High Security Client', 'opt_in_status' => 'opted_in']
        );

        // 4. Conversations
        $this->convA = Conversation::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'contact_id' => $this->contactA->id],
            [
                'phone_number_id' => $this->phoneA->id,
                'status' => 'open',
                'unread_count' => 0,
            ]
        );

        $this->convB = Conversation::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'contact_id' => $this->contactB->id],
            [
                'phone_number_id' => $this->phoneB->id,
                'status' => 'open',
                'unread_count' => 0,
            ]
        );

        // 5. Templates
        $this->templateA = Template::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'name' => 'alpha_promo_tpl'],
            [
                'waba_id' => $this->wabaA->id,
                'category' => 'marketing',
                'language' => 'en',
                'body_text' => 'Hello Alpha Customer!',
                'status' => 'approved',
            ]
        );

        $this->templateB = Template::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'name' => 'beta_classified_tpl'],
            [
                'waba_id' => $this->wabaB->id,
                'category' => 'marketing',
                'language' => 'en',
                'body_text' => 'Hello Beta Confidential Customer!',
                'status' => 'approved',
            ]
        );

        // 6. Flows
        $this->flowA = Flow::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantA->id, 'name' => 'Alpha Welcome Flow'],
            [
                'trigger_type' => 'keyword',
                'trigger_value' => 'hi_alpha',
                'is_active' => true,
                'flow_json' => ['nodes' => [], 'edges' => []],
            ]
        );

        $this->flowB = Flow::withoutGlobalScopes()->firstOrCreate(
            ['tenant_id' => $this->tenantB->id, 'name' => 'Beta Secret Flow'],
            [
                'trigger_type' => 'keyword',
                'trigger_value' => 'hi_beta',
                'is_active' => true,
                'flow_json' => ['nodes' => [], 'edges' => []],
            ]
        );
    }

    /**
     * 1. Deep Test: Cross-Tenant Contact Update Prevention
     */
    public function test_tenant_a_cannot_update_tenant_b_contact(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->patchJson('/api/contacts/' . $this->contactB->id, [
            'name' => 'Hacked Name By Tenant A',
        ]);

        $response->assertStatus(404);

        // Ensure Tenant B's contact name is unchanged
        $this->assertDatabaseHas('contacts', [
            'id' => $this->contactB->id,
            'name' => 'Beta High Security Client',
        ]);
    }

    /**
     * 2. Deep Test: Cross-Tenant Contact Deletion Prevention
     */
    public function test_tenant_a_cannot_delete_tenant_b_contact(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->deleteJson('/api/contacts/' . $this->contactB->id);
        $response->assertStatus(404);

        // Ensure Tenant B's contact still exists
        $this->assertDatabaseHas('contacts', [
            'id' => $this->contactB->id,
        ]);
    }

    /**
     * 3. Deep Test: Cross-Tenant Live Chat Messages Injection Prevention
     */
    public function test_tenant_a_cannot_inject_messages_into_tenant_b_conversation(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->postJson('/api/conversations/' . $this->convB->id . '/messages', [
            'content' => 'Unauthorized injected message from Tenant A',
            'message_type' => 'text',
        ]);

        $response->assertStatus(404);

        // Verify message was never stored for Tenant A in conversation B
        $this->assertDatabaseMissing('messages', [
            'conversation_id' => $this->convB->id,
            'tenant_id' => $this->tenantA->id,
        ]);
    }

    /**
     * 4. Deep Test: Cross-Tenant Template Access & Deletion Prevention
     */
    public function test_tenant_a_cannot_delete_or_access_tenant_b_template(): void
    {
        Sanctum::actingAs($this->userA);

        // Direct show
        $showRes = $this->getJson('/api/templates/' . $this->templateB->id);
        $showRes->assertStatus(404);

        // Direct delete
        $delRes = $this->deleteJson('/api/templates/' . $this->templateB->id);
        $delRes->assertStatus(404);

        $this->assertDatabaseHas('templates', [
            'id' => $this->templateB->id,
            'name' => 'beta_classified_tpl',
        ]);
    }

    /**
     * 5. Deep Test: Cross-Tenant Flow Automation Protection
     */
    public function test_tenant_a_cannot_modify_or_delete_tenant_b_flow(): void
    {
        Sanctum::actingAs($this->userA);

        $showRes = $this->getJson('/api/flows/' . $this->flowB->id);
        $showRes->assertStatus(404);

        $delRes = $this->deleteJson('/api/flows/' . $this->flowB->id);
        $delRes->assertStatus(404);

        $this->assertDatabaseHas('flows', [
            'id' => $this->flowB->id,
            'name' => 'Beta Secret Flow',
        ]);
    }

    /**
     * 6. Deep Test: Cross-Tenant Team Member Deletion Prevention
     */
    public function test_tenant_a_cannot_delete_tenant_b_user(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->deleteJson('/api/team/' . $this->userB->id);
        $response->assertStatus(404);

        $this->assertDatabaseHas('users', [
            'id' => $this->userB->id,
            'name' => 'Agent Beta Deep',
        ]);
    }

    /**
     * 7. Deep Test: Cross-Tenant Meta WABA Credential Leak Prevention
     */
    public function test_tenant_a_only_sees_own_meta_setup_status(): void
    {
        Sanctum::actingAs($this->userA);

        $response = $this->getJson('/api/settings/meta/status');
        $response->assertStatus(200);

        // Tenant A must see WABA_A, never WABA_B
        $response->assertSee('WABA_A_12345');
        $response->assertDontSee('WABA_B_SECRET_99999');
        $response->assertDontSee('Beta Top Secret WhatsApp Account');
    }
}
