<?php

namespace Database\Seeders;

use App\Models\Plan;
use Illuminate\Database\Seeder;

class PlanSeeder extends Seeder
{
    public function run(): void
    {
        $plans = [
            [
                'name' => 'Starter',
                'slug' => 'starter',
                'description' => 'Perfect for small businesses starting with WhatsApp marketing.',
                'badge' => null,
                'cta_text' => 'Start Free Trial',
                'price_monthly' => 999,
                'price_yearly' => 9990,
                'message_quota' => 2000,
                'max_agents' => 2,
                'max_waba' => 1,
                'max_contacts' => 5000,
                'max_campaigns' => 10,
                'features' => [
                    '1 Official WhatsApp Business Number',
                    'Up to 2,000 Messages / mo',
                    'Shared Team Inbox (2 Agents)',
                    'Meta Template Manager',
                    'Basic Broadcast Campaigns',
                    'Standard Support',
                ],
                'is_active' => true,
                'sort_order' => 1,
            ],
            [
                'name' => 'Professional',
                'slug' => 'professional',
                'description' => 'For growing businesses requiring AI automation and higher volumes.',
                'badge' => 'Most Popular',
                'cta_text' => 'Get Started Now',
                'price_monthly' => 2499,
                'price_yearly' => 24990,
                'message_quota' => 15000,
                'max_agents' => 5,
                'max_waba' => 1,
                'max_contacts' => 50000,
                'max_campaigns' => 50,
                'features' => [
                    '1 Official WhatsApp Business Number',
                    'Up to 15,000 Messages / mo',
                    '5 Team Members / Agents (Shared Inbox)',
                    '⚡ Smart AI Agent Auto-Responder',
                    'Visual Drag & Drop Flow Builder',
                    'Advanced Analytics & Reports',
                    'Priority Support',
                ],
                'is_active' => true,
                'sort_order' => 2,
            ],
            [
                'name' => 'Enterprise',
                'slug' => 'enterprise',
                'description' => 'High-volume businesses needing custom integrations and dedicated support.',
                'badge' => null,
                'cta_text' => 'Contact Sales',
                'price_monthly' => 5999,
                'price_yearly' => 59990,
                'message_quota' => -1,
                'max_agents' => -1,
                'max_waba' => 1,
                'max_contacts' => -1,
                'max_campaigns' => -1,
                'features' => [
                    'Dedicated Official WhatsApp Number Setup',
                    'Unlimited Message Throughput',
                    'Unlimited Team Agents',
                    'Custom AI Agent Training',
                    'Dedicated Webhook & API Access',
                    'Custom Integrations (CRM / ERP)',
                    'Dedicated Account Manager',
                ],
                'is_active' => true,
                'sort_order' => 3,
            ],
        ];

        foreach ($plans as $plan) {
            Plan::updateOrCreate(
                ['slug' => $plan['slug']],
                $plan
            );
        }
    }
}
