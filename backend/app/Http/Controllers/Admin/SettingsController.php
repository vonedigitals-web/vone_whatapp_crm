<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Announcement;
use App\Models\FeatureFlag;
use App\Models\PlatformSetting;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    private function defaults(): array
    {
        return [
            'app_name'         => config('app.name', 'WhatsApp CRM'),
            'support_email'    => 'support@example.com',
            'trial_days'       => 14,
            'abuse_thresholds' => ['warning' => 20, 'high' => 50, 'critical' => 80],
            'meta_rates'       => [
                'currency'                   => 'INR',
                'marketing_rate'             => 0.85,
                'utility_rate'               => 0.35,
                'service_rate'               => 0.30,
                'auth_rate'                  => 0.30,
                'markup_percent'             => 15,
                'free_service_conversations' => 1000,
            ],
            'api_keys'         => [
                'meta_app_id'               => env('WHATSAPP_APP_ID', ''),
                'meta_app_secret'           => env('WHATSAPP_APP_SECRET', ''),
                'meta_system_user_token'    => env('WHATSAPP_SYSTEM_USER_TOKEN', ''),
                'meta_config_id'            => env('WHATSAPP_CONFIG_ID', ''),
                'meta_webhook_verify_token' => env('WHATSAPP_WEBHOOK_VERIFY_TOKEN', 'vone_wh_verify_token'),
                'meta_api_version'          => env('WHATSAPP_GRAPH_API_VERSION', 'v20.0'),
                'groq_api_key'              => env('GROQ_API_KEY', ''),
                'openai_api_key'            => env('OPENAI_API_KEY', ''),
                'razorpay_key_id'           => env('RAZORPAY_KEY_ID', ''),
                'razorpay_key_secret'       => env('RAZORPAY_KEY_SECRET', ''),
                'razorpay_webhook_secret'   => env('RAZORPAY_WEBHOOK_SECRET', ''),
                'stripe_public_key'         => env('STRIPE_PUBLIC_KEY', ''),
                'stripe_secret_key'         => env('STRIPE_SECRET_KEY', ''),
                'smtp_host'                 => env('SMTP_HOST', 'smtp.gmail.com'),
                'smtp_port'                 => (string) env('SMTP_PORT', '587'),
                'smtp_username'             => env('SMTP_USERNAME', ''),
                'smtp_password'             => env('SMTP_APP_PASSWORD', ''),
                'smtp_from_name'            => env('SMTP_FROM_NAME', 'V ONE DIGITALS'),
            ],
        ];
    }

    public function index()
    {
        $defaults = $this->defaults();
        $rows = PlatformSetting::all()->keyBy('setting_key');

        $settings = [];
        foreach (array_keys($defaults) as $key) {
            $settings[$key] = $rows->has($key)
                ? $rows[$key]->setting_value
                : $defaults[$key];
        }

        return response()->json(['data' => $settings]);
    }

    public function update(Request $request)
    {
        $validated = $request->validate([
            'settings'                                       => 'required|array',
            'settings.app_name'                              => 'required|string|max:255',
            'settings.support_email'                         => 'required|email|max:255',
            'settings.trial_days'                            => 'required|integer|min:0',
            'settings.abuse_thresholds'                      => 'required|array',
            'settings.abuse_thresholds.warning'              => 'required|integer|min:0',
            'settings.abuse_thresholds.high'                 => 'required|integer|min:0',
            'settings.abuse_thresholds.critical'             => 'required|integer|min:0',
            'settings.meta_rates'                            => 'sometimes|array',
            'settings.meta_rates.currency'                   => 'sometimes|string|max:10',
            'settings.meta_rates.marketing_rate'             => 'sometimes|numeric|min:0',
            'settings.meta_rates.utility_rate'               => 'sometimes|numeric|min:0',
            'settings.meta_rates.service_rate'               => 'sometimes|numeric|min:0',
            'settings.meta_rates.auth_rate'                  => 'sometimes|numeric|min:0',
            'settings.meta_rates.markup_percent'             => 'sometimes|numeric|min:0',
            'settings.meta_rates.free_service_conversations' => 'sometimes|integer|min:0',
            'settings.api_keys'                              => 'sometimes|array',
            'settings.api_keys.meta_app_id'                 => 'nullable|string|max:255',
            'settings.api_keys.meta_app_secret'             => 'nullable|string|max:255',
            'settings.api_keys.meta_system_user_token'      => 'nullable|string',
            'settings.api_keys.meta_config_id'              => 'nullable|string|max:255',
            'settings.api_keys.meta_webhook_verify_token'   => 'nullable|string|max:255',
            'settings.api_keys.meta_api_version'            => 'nullable|string|max:20',
            'settings.api_keys.groq_api_key'                => 'nullable|string|max:255',
            'settings.api_keys.openai_api_key'              => 'nullable|string|max:255',
            'settings.api_keys.razorpay_key_id'             => 'nullable|string|max:255',
            'settings.api_keys.razorpay_key_secret'         => 'nullable|string|max:255',
            'settings.api_keys.razorpay_webhook_secret'     => 'nullable|string|max:255',
            'settings.api_keys.stripe_public_key'           => 'nullable|string|max:255',
            'settings.api_keys.stripe_secret_key'           => 'nullable|string|max:255',
            'settings.api_keys.smtp_host'                   => 'nullable|string|max:255',
            'settings.api_keys.smtp_port'                   => 'nullable|string|max:10',
            'settings.api_keys.smtp_username'               => 'nullable|string|max:255',
            'settings.api_keys.smtp_password'               => 'nullable|string|max:255',
            'settings.api_keys.smtp_from_name'              => 'nullable|string|max:255',
        ]);

        $map = [
            'app_name'         => 'app_name',
            'support_email'    => 'support_email',
            'trial_days'       => 'trial_days',
            'abuse_thresholds' => 'abuse_thresholds',
            'meta_rates'       => 'meta_rates',
            'api_keys'         => 'api_keys',
        ];

        foreach ($map as $key => $column) {
            if (isset($validated['settings'][$key])) {
                PlatformSetting::updateOrCreate(
                    ['setting_key' => $column],
                    ['setting_value' => $validated['settings'][$key]]
                );
            }
        }

        return response()->json(['data' => $this->index()->getData(true)['data'], 'message' => 'Settings updated successfully.']);
    }

    public function featureFlags()
    {
        $flags = FeatureFlag::orderByDesc('created_at')->get();

        return response()->json(['data' => $flags]);
    }

    public function toggleFeatureFlag(Request $request, $id)
    {
        $flag = FeatureFlag::findOrFail($id);
        $enabled = $request->has('enabled_by_default')
            ? $request->boolean('enabled_by_default')
            : !$flag->enabled_by_default;

        $flag->update(['enabled_by_default' => $enabled]);

        return response()->json([
            'data' => $flag,
            'message' => "Feature flag '{$flag->name}' is now " . ($enabled ? 'enabled' : 'disabled') . '.',
        ]);
    }

    public function updateFeatureFlag(Request $request, $id)
    {
        return $this->toggleFeatureFlag($request, $id);
    }

    public function announcements()
    {
        $announcements = Announcement::orderByDesc('created_at')->paginate(25);

        return response()->json([
            'data' => $announcements->items(),
            'meta' => [
                'current_page' => $announcements->currentPage(),
                'last_page'    => $announcements->lastPage(),
                'per_page'     => $announcements->perPage(),
                'total'        => $announcements->total(),
            ],
        ]);
    }

    public function storeAnnouncement(Request $request)
    {
        $validated = $request->validate([
            'title'      => 'required|string|max:255',
            'content'    => 'required|string',
            'type'       => 'sometimes|string|in:info,warning,maintenance,feature',
            'is_active'  => 'boolean',
            'show_from'  => 'nullable|date',
            'show_until' => 'nullable|date|after:show_from',
        ]);

        $validated['created_by'] = $request->user()?->id;

        $announcement = Announcement::create($validated);

        return response()->json(['data' => $announcement], 201);
    }

    public function destroyAnnouncement($id)
    {
        $announcement = Announcement::findOrFail($id);
        $announcement->delete();

        return response()->json(['message' => 'Announcement deleted.']);
    }

    public function destroyAllAnnouncements()
    {
        $count = Announcement::count();
        Announcement::query()->delete();

        return response()->json([
            'success' => true,
            'message' => "Cleared {$count} announcement(s).",
            'deleted_count' => $count,
        ]);
    }

    public function testApiKeys(Request $request)
    {
        $keys = $request->input('api_keys', []);
        
        if (empty($keys)) {
            $row = PlatformSetting::where('setting_key', 'api_keys')->first();
            $keys = $row ? $row->setting_value : $this->defaults()['api_keys'];
        }

        $results = [];

        // 1. Test Meta / WhatsApp Credentials
        $metaToken = $keys['meta_system_user_token'] ?? null;
        $metaAppId = $keys['meta_app_id'] ?? null;
        $apiVersion = $keys['meta_api_version'] ?? 'v20.0';

        if (!empty($metaToken)) {
            try {
                $start = microtime(true);
                $res = \Illuminate\Support\Facades\Http::timeout(6)
                    ->get("https://graph.facebook.com/{$apiVersion}/app", [
                        'access_token' => $metaToken,
                    ]);
                $latency = (int) round((microtime(true) - $start) * 1000);

                if ($res->successful()) {
                    $appData = $res->json();
                    $results['meta'] = [
                        'service'    => 'Meta / WhatsApp Cloud API',
                        'status'     => 'valid',
                        'message'    => 'Successfully connected to Meta App: ' . ($appData['name'] ?? $appData['id'] ?? 'Verified'),
                        'latency_ms' => $latency,
                        'details'    => [
                            'app_id'   => $appData['id'] ?? $metaAppId,
                            'app_name' => $appData['name'] ?? 'Meta App',
                        ],
                    ];
                } else {
                    $err = $res->json('error.message') ?? 'Invalid token or permissions';
                    $results['meta'] = [
                        'service'    => 'Meta / WhatsApp Cloud API',
                        'status'     => 'invalid',
                        'message'    => 'Meta API Error: ' . $err,
                        'latency_ms' => $latency,
                    ];
                }
            } catch (\Throwable $e) {
                $results['meta'] = [
                    'service' => 'Meta / WhatsApp Cloud API',
                    'status'  => 'error',
                    'message' => 'Connection failed: ' . $e->getMessage(),
                ];
            }
        } else {
            $results['meta'] = [
                'service' => 'Meta / WhatsApp Cloud API',
                'status'  => 'missing',
                'message' => 'System user access token not provided.',
            ];
        }

        // 2. Test Groq AI Engine
        $groqKey = $keys['groq_api_key'] ?? null;
        if (!empty($groqKey)) {
            try {
                $start = microtime(true);
                $res = \Illuminate\Support\Facades\Http::withToken($groqKey)
                    ->timeout(6)
                    ->get('https://api.groq.com/openai/v1/models');
                $latency = (int) round((microtime(true) - $start) * 1000);

                if ($res->successful()) {
                    $models = $res->json('data', []);
                    $results['groq'] = [
                        'service'    => 'Groq LLaMA-3 AI Engine',
                        'status'     => 'valid',
                        'message'    => 'Groq API Key valid (' . count($models) . ' models available).',
                        'latency_ms' => $latency,
                    ];
                } else {
                    $err = $res->json('error.message') ?? 'Invalid API key';
                    $results['groq'] = [
                        'service'    => 'Groq LLaMA-3 AI Engine',
                        'status'     => 'invalid',
                        'message'    => 'Groq Auth Error: ' . $err,
                        'latency_ms' => $latency,
                    ];
                }
            } catch (\Throwable $e) {
                $results['groq'] = [
                    'service' => 'Groq LLaMA-3 AI Engine',
                    'status'  => 'error',
                    'message' => 'Connection failed: ' . $e->getMessage(),
                ];
            }
        } else {
            $results['groq'] = [
                'service' => 'Groq LLaMA-3 AI Engine',
                'status'  => 'missing',
                'message' => 'Groq API Key not configured.',
            ];
        }

        // 3. Test OpenAI API (optional)
        $openaiKey = $keys['openai_api_key'] ?? null;
        if (!empty($openaiKey)) {
            try {
                $start = microtime(true);
                $res = \Illuminate\Support\Facades\Http::withToken($openaiKey)
                    ->timeout(6)
                    ->get('https://api.openai.com/v1/models');
                $latency = (int) round((microtime(true) - $start) * 1000);

                if ($res->successful()) {
                    $results['openai'] = [
                        'service'    => 'OpenAI Engine',
                        'status'     => 'valid',
                        'message'    => 'OpenAI API Key valid.',
                        'latency_ms' => $latency,
                    ];
                } else {
                    $results['openai'] = [
                        'service'    => 'OpenAI Engine',
                        'status'     => 'invalid',
                        'message'    => 'OpenAI Auth Error: ' . ($res->json('error.message') ?? 'Invalid API key'),
                        'latency_ms' => $latency,
                    ];
                }
            } catch (\Throwable $e) {
                $results['openai'] = [
                    'service' => 'OpenAI Engine',
                    'status'  => 'error',
                    'message' => 'Connection failed: ' . $e->getMessage(),
                ];
            }
        } else {
            $results['openai'] = [
                'service' => 'OpenAI Engine',
                'status'  => 'skipped',
                'message' => 'OpenAI API Key optional (not configured).',
            ];
        }

        // 4. Test Razorpay
        $rzpKey = $keys['razorpay_key_id'] ?? null;
        $rzpSecret = $keys['razorpay_key_secret'] ?? null;
        if (!empty($rzpKey) && !empty($rzpSecret)) {
            try {
                $start = microtime(true);
                $res = \Illuminate\Support\Facades\Http::withBasicAuth($rzpKey, $rzpSecret)
                    ->timeout(6)
                    ->get('https://api.razorpay.com/v1/items?count=1');
                $latency = (int) round((microtime(true) - $start) * 1000);

                if ($res->successful()) {
                    $results['razorpay'] = [
                        'service'    => 'Razorpay Gateway',
                        'status'     => 'valid',
                        'message'    => 'Razorpay Key & Secret verified successfully.',
                        'latency_ms' => $latency,
                    ];
                } else {
                    $err = $res->json('error.description') ?? 'Authentication failed';
                    $results['razorpay'] = [
                        'service'    => 'Razorpay Gateway',
                        'status'     => 'invalid',
                        'message'    => 'Razorpay Auth Error: ' . $err,
                        'latency_ms' => $latency,
                    ];
                }
            } catch (\Throwable $e) {
                $results['razorpay'] = [
                    'service' => 'Razorpay Gateway',
                    'status'  => 'error',
                    'message' => 'Connection failed: ' . $e->getMessage(),
                ];
            }
        } else {
            $results['razorpay'] = [
                'service' => 'Razorpay Gateway',
                'status'  => 'missing',
                'message' => 'Razorpay Key ID and/or Secret missing.',
            ];
        }

        // 5. Test SMTP
        $smtpHost = $keys['smtp_host'] ?? 'smtp.gmail.com';
        $smtpPort = (int) ($keys['smtp_port'] ?? 587);
        if (!empty($smtpHost) && !empty($smtpPort)) {
            try {
                $start = microtime(true);
                $fp = @fsockopen($smtpHost, $smtpPort, $errno, $errstr, 4);
                $latency = (int) round((microtime(true) - $start) * 1000);

                if ($fp) {
                    fclose($fp);
                    $results['smtp'] = [
                        'service'    => 'SMTP Mail Server',
                        'status'     => 'valid',
                        'message'    => "SMTP Server reachable at {$smtpHost}:{$smtpPort}",
                        'latency_ms' => $latency,
                    ];
                } else {
                    $results['smtp'] = [
                        'service'    => 'SMTP Mail Server',
                        'status'     => 'warning',
                        'message'    => "Could not connect to {$smtpHost}:{$smtpPort} ({$errstr})",
                        'latency_ms' => $latency,
                    ];
                }
            } catch (\Throwable $e) {
                $results['smtp'] = [
                    'service' => 'SMTP Mail Server',
                    'status'  => 'error',
                    'message' => 'Socket error: ' . $e->getMessage(),
                ];
            }
        }

        return response()->json([
            'success'   => true,
            'data'      => $results,
            'timestamp' => now()->toIso8601String(),
        ]);
    }
}
