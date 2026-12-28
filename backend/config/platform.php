<?php

return [
    'impersonation' => [
        'rate_limit' => (int) env('IMPERSONATION_RATE_LIMIT', 100),
        'expiry_minutes' => (int) env('IMPERSONATION_EXPIRY_MINUTES', 30),
    ],
    'abuse' => [
        'signup_risk_threshold' => (int) env('ABUSE_SIGNUP_RISK_THRESHOLD', 30),
        'usage_anomaly_threshold' => (int) env('ABUSE_USAGE_ANOMALY_THRESHOLD', 40),
        'behavior_risk_threshold' => (int) env('ABUSE_BEHAVIOR_RISK_THRESHOLD', 30),
        'auto_suspend_threshold' => (int) env('ABUSE_AUTO_SUSPEND_THRESHOLD', 81),
    ],
    'trial_days' => (int) env('TRIAL_DAYS', 14),
    'metrics_collection_interval' => 10,
    // Super admin email — gets enterprise-level access bypass. Set in .env as ADMIN_SUPER_EMAIL
    'admin_super_email' => env('ADMIN_SUPER_EMAIL', ''),
    // Default country code for phone normalization (e.g. 91 for India, 1 for US)
    'default_country_code' => env('DEFAULT_COUNTRY_CODE', '91'),
];
