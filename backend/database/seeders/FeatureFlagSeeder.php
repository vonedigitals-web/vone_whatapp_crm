<?php

namespace Database\Seeders;

use App\Models\FeatureFlag;
use Illuminate\Database\Seeder;

class FeatureFlagSeeder extends Seeder
{
    public function run(): void
    {
        $flags = [
            [
                'name' => 'ai_agent',
                'description' => 'AI agent auto-reply and handoff capabilities for tenants.',
                'is_global' => false,
                'enabled_by_default' => true,
            ],
            [
                'name' => 'flow_builder',
                'description' => 'Visual flow builder for automation sequences.',
                'is_global' => true,
                'enabled_by_default' => true,
            ],
            [
                'name' => 'catalog_commerce',
                'description' => 'Catalog and commerce features (enabled on higher plans).',
                'is_global' => false,
                'enabled_by_default' => false,
            ],
            [
                'name' => 'webhook_out',
                'description' => 'Outbound webhooks for tenant integrations.',
                'is_global' => true,
                'enabled_by_default' => true,
            ],
            [
                'name' => 'team_management',
                'description' => 'Multi-user team management, roles and permissions.',
                'is_global' => true,
                'enabled_by_default' => true,
            ],
            [
                'name' => 'template_media',
                'description' => 'Media templates support (image, video, document).',
                'is_global' => true,
                'enabled_by_default' => true,
            ],
        ];

        foreach ($flags as $flag) {
            FeatureFlag::updateOrCreate(
                ['name' => $flag['name']],
                $flag
            );
        }
    }
}
