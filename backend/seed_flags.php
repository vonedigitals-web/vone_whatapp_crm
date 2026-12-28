<?php

require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Console\Kernel::class);
$kernel->bootstrap();

use App\Models\FeatureFlag;

$flags = [
    [
        'name' => 'AI Assistant & Auto Reply',
        'description' => 'Enables automated AI customer support, knowledge base ingestion, and smart responses.',
        'is_global' => true,
        'enabled_by_default' => true,
    ],
    [
        'name' => 'Visual Flow Builder Automation',
        'description' => 'Enables node-based visual drag-and-drop conversational chatbot builder.',
        'is_global' => true,
        'enabled_by_default' => true,
    ],
    [
        'name' => 'Bulk Broadcast Campaigns',
        'description' => 'Allows tenants to schedule and send high-volume WhatsApp template broadcasts.',
        'is_global' => true,
        'enabled_by_default' => true,
    ],
    [
        'name' => 'E-Commerce Product Catalog',
        'description' => 'Enables WhatsApp interactive product catalogs, carts, and order checkout.',
        'is_global' => true,
        'enabled_by_default' => true,
    ],
    [
        'name' => 'Multi-Agent Shared Team Inbox',
        'description' => 'Allows routing conversations to human agents with internal notes and auto-assignment.',
        'is_global' => true,
        'enabled_by_default' => true,
    ],
    [
        'name' => 'Meta Co-Branded Embedded Signup',
        'description' => 'Allows fast 1-click WhatsApp onboarding via Meta Embedded Facebook Login dialog.',
        'is_global' => true,
        'enabled_by_default' => true,
    ],
];

foreach ($flags as $f) {
    FeatureFlag::firstOrCreate(['name' => $f['name']], $f);
}

echo "Total Feature Flags in Database: " . FeatureFlag::count() . "\n";
foreach (FeatureFlag::all() as $flag) {
    echo " - [{$flag->id}] {$flag->name} (" . ($flag->enabled_by_default ? 'Enabled' : 'Disabled') . ")\n";
}
