<?php

namespace App\Services\AI;

use App\Models\AIAgentConfig;
use App\Models\Conversation;
use App\Models\Message;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class AIReply
{
    public function __construct(
        public string $text,
        public float $confidence,
        public ?float $cost = null,
        public ?array $metadata = [],
    ) {}
}

class AIAgentService
{
    protected string $apiKey;
    protected string $baseUrl = 'https://api.groq.com/openai/v1';

    public function __construct()
    {
        $this->apiKey = config('services.groq.api_key') ?? env('GROQ_API_KEY');
    }

    /**
     * Generate an AI reply for a conversation.
     */
    public function generateReply(Conversation $conversation, AIAgentConfig $config): AIReply
    {
        // Resolve recent outbound template in conversation
        $lastTmplMsg = Message::withoutGlobalScopes()
            ->where('conversation_id', $conversation->id)
            ->where('direction', 'outbound')
            ->where(function ($q) {
                $q->where('type', 'template')
                  ->orWhere('is_template', true)
                  ->orWhereNotNull('template_name');
            })
            ->latest('id')
            ->first();

        $lastTemplate = null;
        $renderedTemplateBody = null;
        if ($lastTmplMsg) {
            $tmplName = $lastTmplMsg->template_name ?? ($lastTmplMsg->content['template_name'] ?? null);
            $lastTemplate = \App\Models\Template::withoutGlobalScopes()
                ->where('tenant_id', $conversation->tenant_id)
                ->when($tmplName, fn($q) => $q->where('name', $tmplName))
                ->first();
            $renderedTemplateBody = $lastTmplMsg->content['text'] ?? ($lastTemplate?->body_text ?? null);
        }

        $systemPrompt = $this->buildSystemPrompt($config, $lastTemplate, $renderedTemplateBody);
        $messages = $this->buildContext($conversation, $config, $lastTemplate, $renderedTemplateBody);

        $start = microtime(true);

        try {
            $response = Http::withToken($this->apiKey)
                ->post("{$this->baseUrl}/chat/completions", [
                    'model' => $config->model,
                    'messages' => array_merge([
                        ['role' => 'system', 'content' => $systemPrompt],
                    ], $messages),
                    'temperature' => (float) $config->temperature,
                    'max_tokens' => (int) $config->max_tokens,
                    'response_format' => ['type' => 'json_object'],
                ]);

            if ($response->failed()) {
                throw new \RuntimeException('AI API error: ' . $response->body());
            }

            $data = $response->json();
            $content = $data['choices'][0]['message']['content'] ?? '{"reply":"","confidence":0}';

            // Ask the model to return structured JSON: { reply, confidence }
            $parsed = json_decode($content, true) ?? ['reply' => '', 'confidence' => 0];

            $usage = $data['usage'] ?? null;
            $cost = null;
            if ($usage) {
                $cost = $this->estimateCost($config->model, $usage['prompt_tokens'] ?? 0, $usage['completion_tokens'] ?? 0);
            }

            return new AIReply(
                text: $parsed['reply'] ?? '',
                confidence: (float) ($parsed['confidence'] ?? 0),
                cost: $cost,
                metadata: [
                    'latency_ms' => round((microtime(true) - $start) * 1000),
                    'tokens' => $usage ?? null,
                ],
            );
        } catch (\Throwable $e) {
            Log::error('AI reply failed', [
                'conversation_id' => $conversation->id,
                'error' => $e->getMessage(),
            ]);

            return new AIReply(text: '', confidence: 0);
        }
    }

    /**
     * Build the system prompt from client config + knowledge base + template context.
     */
    protected function buildSystemPrompt(AIAgentConfig $config, ?\App\Models\Template $lastTemplate = null, ?string $renderedTemplateBody = null): string
    {
        $kb = $config->knowledge_base ?? $config->business_context ?? '';
        $tone = $config->tone ?? 'friendly, professional, concise';
        $language = $config->language_override ?? 'customer language';

        $prompt = <<<EOT
You are a helpful customer support agent on WhatsApp for a business.
Business tone: {$tone}
Language: {$language}

KNOWLEDGE BASE & CONTEXT:
{$kb}
EOT;

        if ($config->tenant_id) {
            $tenantTemplates = \App\Models\Template::withoutGlobalScopes()
                ->where('tenant_id', $config->tenant_id)
                ->whereIn('status', ['APPROVED', 'approved'])
                ->get();

            if ($tenantTemplates->isNotEmpty()) {
                $prompt .= "\n\nACTIVE BUSINESS PROMOTIONS & APPROVED TEMPLATES:";
                foreach ($tenantTemplates as $tt) {
                    $prompt .= "\n• [{$tt->name}] ({$tt->category}): \"{$tt->body_text}\"";
                }
            }
        }

        if ($lastTemplate || !empty($renderedTemplateBody)) {
            $tName = $lastTemplate?->name ?? 'Recent Campaign';
            $tBody = $renderedTemplateBody ?: $lastTemplate?->body_text;
            $prompt .= "\n\nRECENT CAMPAIGN TEMPLATE SENT TO CUSTOMER:";
            $prompt .= "\nTemplate Name: {$tName}";
            $prompt .= "\nTemplate Content: \"{$tBody}\"";
            $prompt .= "\nIf customer says 'hi', asks 'what is that?', 'what is this?', 'tell me more', or asks about discounts, coupons, promo codes, or offers in this template, answer helpfully and accurately based on the template content above.";
        }

        $prompt .= "\n\nRespond in JSON format only:\n{\"reply\": \"<your reply text>\", \"confidence\": <0.0 to 1.0>}";

        return $prompt;
    }

    /**
     * Build the last N messages as context.
     */
    protected function buildContext(Conversation $conversation, AIAgentConfig $config, ?\App\Models\Template $lastTemplate = null, ?string $renderedTemplateBody = null): array
    {
        $window = (int) $config->context_window ?: 10;

        $history = Message::where('conversation_id', $conversation->id)
            ->orderByDesc('id')
            ->limit($window)
            ->get()
            ->reverse();

        $contactName = $conversation->contact?->name ?? $conversation->contact?->phone ?? 'Customer';

        return array_merge(
            [['role' => 'system', 'content' => "You are talking to {$contactName}."]],
            $history->map(function (Message $m) use ($renderedTemplateBody, $lastTemplate) {
                $text = $m->content['text'] ?? null;
                if (empty($text) && ($m->type === 'template' || $m->is_template || !empty($m->template_name))) {
                    $text = $renderedTemplateBody ?: ($lastTemplate?->body_text ?? "Template Message: " . ($m->template_name ?? 'Offer'));
                }
                return [
                    'role' => $m->direction === 'inbound' ? 'user' : 'assistant',
                    'content' => $text ?: '[' . $m->type . ']',
                ];
            })->values()->all()
        );
    }

    protected function estimateCost(string $model, int $inputTokens, int $outputTokens): float
    {
        $modelConfig = config('ai.models.' . $model, config('ai.models.llama-3.3-70b-versatile'));

        return (
            ($inputTokens / 1000) * $modelConfig['cost_per_1k_input']
            + ($outputTokens / 1000) * $modelConfig['cost_per_1k_output']
        );
    }

    /**
     * Detect the language of free text.
     */
    public function detectLanguage(string $text): string
    {
        if (preg_match('/[\x{0900}-\x{097F}]/u', $text)) return 'hi';
        if (preg_match('/[\x{0C00}-\x{0C7F}]/u', $text)) return 'te';
        if (preg_match('/[\x{0B80}-\x{0BFF}]/u', $text)) return 'ta';
        if (preg_match('/[\x{0A00}-\x{0A7F}]/u', $text)) return 'gu';
        if (preg_match('/[\x{0980}-\x{09FF}]/u', $text)) return 'bn';
        if (preg_match('/[\u4e00-\u9fff]/u', $text)) return 'zh';
        if (preg_match('/[\x{0600}-\x{06FF}]/u', $text)) return 'ar';
        return 'en';
    }
}