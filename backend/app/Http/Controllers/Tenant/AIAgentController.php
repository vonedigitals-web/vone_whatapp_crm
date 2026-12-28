<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AIAgentConfig;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AIAgentController extends Controller
{
    /**
     * Get AI Agent settings for tenant.
     */
    public function config(Request $request)
    {
        $tenantId = $this->tenantId($request);

        $config = AIAgentConfig::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

        return response()->json($config ?? [
            'is_enabled'            => true,
            'system_prompt'         => "You are a professional, helpful customer service AI assistant for our WhatsApp business. Answer customer inquiries politely, concisely, and accurately.\n\nIf a question is outside our business context or you are unsure, respond with: \"[HANDOFF] Let me connect you with a human team member to assist you with this.\"",
            'business_context'      => "Business FAQs:\n- Operating Hours: Mon-Sat 9 AM to 7 PM\n- Delivery: Nationwide within 2-3 business days\n- Returns: 7-day hassle-free return policy\n- Payment Methods: UPI, Cards, NetBanking, COD",
            'ai_provider'           => 'openai',
            'model'                 => 'llama-3.3-70b-versatile',
            'max_context_messages'  => 8,
            'auto_handoff_keywords' => ['talk to human', 'human', 'agent', 'support representative', 'executive'],
            'handoff_message'       => 'Let me connect you with one of our human team members.',
        ]);
    }

    /**
     * Update AI Agent settings for tenant.
     */
    public function updateConfig(Request $request)
    {
        $tenantId = $this->tenantId($request);

        if ($request->has('auto_reply_template_id') && empty($request->input('auto_reply_template_id'))) {
            $request->merge(['auto_reply_template_id' => null]);
        }

        $validated = $request->validate([
            'is_enabled'            => 'nullable|boolean',
            'system_prompt'         => 'nullable|string',
            'business_context'      => 'nullable|string',
            'ai_provider'           => 'nullable|string|in:claude,openai,groq',
            'model'                 => 'nullable|string|max:100',
            'max_context_messages'  => 'nullable|integer|min:1|max:30',
            'auto_handoff_keywords' => 'nullable',
            'handoff_message'       => 'nullable|string|max:500',
            'welcome_image_url'     => 'nullable|string|max:500',
            'auto_reply_image_url'  => 'nullable|string|max:500',
            'auto_reply_image_mode' => 'nullable|string|in:greeting_only,always,never',
            'auto_reply_template_id'=> 'nullable|integer|exists:templates,id',
            'temperature'           => 'nullable|numeric|min:0|max:2',
            'max_tokens'            => 'nullable|integer|min:50|max:4096',
        ]);

        if (isset($validated['auto_handoff_keywords']) && is_string($validated['auto_handoff_keywords'])) {
            $validated['auto_handoff_keywords'] = array_values(array_filter(array_map('trim', explode(',', $validated['auto_handoff_keywords']))));
        }

        $config = AIAgentConfig::withoutGlobalScopes()->updateOrCreate(
            ['tenant_id' => $tenantId],
            $validated
        );

        return response()->json([
            'data'    => $config,
            'message' => 'AI Agent configuration updated successfully.',
        ]);
    }

    /**
     * Live test sandbox prompt against configured AI.
     */
    public function testPrompt(Request $request)
    {
        $prompt = $request->input('prompt', 'Hello! What are your business operating hours?');
        $system = $request->input('system_prompt', 'You are a helpful customer support assistant.');
        $businessContext = $request->input('business_context', '');
        $model = $request->input('model', 'llama-3.3-70b-versatile');
        $apiKey = config('services.groq.api_key', env('GROQ_API_KEY'));

        if (empty($apiKey)) {
            return response()->json(['error' => 'GROQ_API_KEY is not configured in .env.'], 500);
        }

        $fullSystemPrompt = $system . (!empty($businessContext) ? "\n\nBusiness Context & FAQs:\n" . $businessContext : "");

        try {
            $response = Http::withToken($apiKey)
                ->timeout(20)
                ->post('https://api.groq.com/openai/v1/chat/completions', [
                    'model'    => $model,
                    'messages' => [
                        ['role' => 'system', 'content' => $fullSystemPrompt],
                        ['role' => 'user', 'content' => $prompt],
                    ],
                    'max_tokens'  => (int) $request->input('max_tokens', 400),
                    'temperature' => (float) $request->input('temperature', 0.7),
                ]);

            if ($response->failed()) {
                return response()->json([
                    'error' => $response->json('error.message') ?? 'AI API request failed.',
                ], 422);
            }

            $reply = $response->json('choices.0.message.content');
            $isHandoff = str_contains($reply, '[HANDOFF]');

            return response()->json([
                'success'    => true,
                'reply'      => str_replace('[HANDOFF]', '', $reply),
                'is_handoff' => $isHandoff,
                'model'      => $model,
                'usage'      => $response->json('usage'),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['error' => 'AI generation failed: ' . $e->getMessage()], 500);
        }
    }

    /**
     * Upload or append knowledge document to AI Agent business context.
     */
    public function uploadKnowledge(Request $request)
    {
        $tenantId = $this->tenantId($request);
        $request->validate([
            'content' => 'nullable|string',
            'file'    => 'nullable|file|mimes:txt,csv,md,pdf,json|max:10240',
        ]);

        $textToAppend = $request->input('content', '');

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $extension = strtolower($file->getClientOriginalExtension());
            if (in_array($extension, ['txt', 'csv', 'md', 'json'])) {
                $fileContent = file_get_contents($file->getRealPath());
                $textToAppend .= "\n" . $fileContent;
            }
        }

        $config = AIAgentConfig::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if (!$config) {
            $config = AIAgentConfig::create([
                'tenant_id'        => $tenantId,
                'business_context' => trim($textToAppend),
            ]);
        } else {
            $existing = $config->business_context ?? '';
            $config->update([
                'business_context' => trim($existing . "\n\n" . $textToAppend),
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Knowledge base updated successfully.',
            'data'    => $config,
        ]);
    }
}
