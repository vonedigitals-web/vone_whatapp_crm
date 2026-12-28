<?php

return [
    'api_version' => env('WHATSAPP_GRAPH_API_VERSION', 'v20.0'),
    'graph_url' => env('WHATSAPP_GRAPH_URL', 'https://graph.facebook.com'),
    'app_id' => env('WHATSAPP_APP_ID'),
    'app_secret' => env('WHATSAPP_APP_SECRET'),
    'system_user_token' => env('WHATSAPP_SYSTEM_USER_TOKEN'),
    'webhook_verify_token' => env('WHATSAPP_WEBHOOK_VERIFY_TOKEN'),
    'config_id' => env('WHATSAPP_CONFIG_ID'),
    'waba_id' => env('WHATSAPP_WABA_ID'),
    'phone_number_id' => env('WHATSAPP_PHONE_NUMBER_ID'),
    'redirect_uri' => env('WHATSAPP_REDIRECT_URI'),

    'message_types' => [
        'text', 'image', 'video', 'audio', 'document',
        'location', 'sticker', 'reaction', 'interactive', 'template',
    ],

    'template_categories' => ['marketing', 'utility', 'authentication'],

    'quality_tiers' => [
        'unverified' => 0,
        'TIER_100' => 100,
        'TIER_1K' => 1000,
        'TIER_10K' => 10000,
        'TIER_100K' => 100000,
        'TIER_UNLIMITED' => 1000000,
    ],

    'quality_ratings' => ['green', 'yellow', 'red'],

    'conversation_window_hours' => 24,

    'rate_limits' => [
        'messages_per_second' => 80,
        'campaign_batch_size' => 50,
        'campaign_batch_delay_ms' => 1000,
    ],
];
