<?php

return [
    'default' => env('AI_DEFAULT_MODEL', 'llama-3.3-70b-versatile'),
    'models' => [
        'llama-3.3-70b-versatile' => [
            'max_tokens' => 128000,
            'cost_per_1k_input' => 0.00059,
            'cost_per_1k_output' => 0.00079,
        ],
        'mixtral-8x7b-32768' => [
            'max_tokens' => 32768,
            'cost_per_1k_input' => 0.00027,
            'cost_per_1k_output' => 0.00027,
        ],
        'llama-3.1-8b-instant' => [
            'max_tokens' => 8192,
            'cost_per_1k_input' => 0.0001,
            'cost_per_1k_output' => 0.0001,
        ],
    ],
    'default_temperature' => (float) env('AI_DEFAULT_TEMPERATURE', 0.7),
    'default_max_tokens' => (int) env('AI_DEFAULT_MAX_TOKENS', 500),
    'confidence_threshold' => (float) env('AI_CONFIDENCE_THRESHOLD', 0.8),
    'context_window' => (int) env('AI_CONTEXT_WINDOW', 10),
    'handoff_message' => 'Let me connect you with a human agent.',
    'auto_handoff_keywords' => ['agent', 'human', 'person', 'talk to someone', 'real person'],
];