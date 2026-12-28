<?php

return [

    'openai' => [
        'api_key'  => env('OPENAI_API_KEY'),
        'org_id'   => env('OPENAI_ORG_ID'),
        'model'    => env('AI_DEFAULT_MODEL', 'llama-3.3-70b-versatile'),
    ],

    'groq' => [
        'api_key' => env('GROQ_API_KEY'),
        'model'   => env('AI_DEFAULT_MODEL', 'llama-3.3-70b-versatile'),
    ],

    'razorpay' => [
        'key_id'         => env('RAZORPAY_KEY_ID'),
        'key_secret'     => env('RAZORPAY_KEY_SECRET'),
        'webhook_secret' => env('RAZORPAY_WEBHOOK_SECRET'),
    ],

    'stripe' => [
        'key'            => env('STRIPE_KEY'),
        'secret'         => env('STRIPE_SECRET'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
    ],

    'aws' => [
        'key'    => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
        'bucket' => env('AWS_BUCKET'),
    ],

    'mail' => [
        'host'     => env('SMTP_HOST', 'smtp.gmail.com'),
        'port'     => env('SMTP_PORT', 587),
        'username' => env('SMTP_USERNAME'),
        'password' => env('SMTP_APP_PASSWORD'),
        'from'     => [
            'address' => env('SMTP_USERNAME'),
            'name'    => env('SMTP_FROM_NAME', 'V ONE DIGITALS'),
        ],
    ],

];