<?php

namespace App\Services\Flow;

use App\Models\Flow;
use App\Models\FlowRun;
use App\Models\Conversation;
use App\Models\Contact;
use App\Models\PhoneNumber;
use App\Models\Message;
use App\Models\WABA;
use App\Services\WhatsApp\WhatsAppAPIService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class FlowEngine
{
    /**
     * Handle incoming WhatsApp message: advance existing running flow or start a new matched flow.
     */
    public function handleInbound(int $tenantId, Conversation $conversation, Message $message, Contact $contact, ?PhoneNumber $phone): bool
    {
        $content = $message->content;
        $inboundText = is_string($content) ? $content : ($content['text'] ?? $content['button_payload'] ?? $content['title'] ?? '');
        $inboundText = trim($inboundText);

        // 1. Check if there is already an active flow_run running for this contact
        $activeRun = FlowRun::where('contact_id', $contact->id)
            ->where('status', 'running')
            ->latest('id')
            ->first();

        if ($activeRun) {
            $flow = Flow::withoutGlobalScopes()->where('id', $activeRun->flow_id)->where('is_active', true)->first();
            if ($flow) {
                $this->advanceFlowRun($activeRun, $flow, $conversation, $contact, $phone, $inboundText);
                return true;
            } else {
                $activeRun->update(['status' => 'abandoned', 'completed_at' => now()]);
            }
        }

        // 2. No running flow: Check if any active flow matches this trigger
        $flows = Flow::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->get();

        foreach ($flows as $flow) {
            if ($this->matchesTrigger($flow, $inboundText, $conversation)) {
                $this->startFlow($flow, $conversation, $contact, $phone, $inboundText);
                return true;
            }
        }

        return false;
    }

    /**
     * Check if the incoming message matches the flow's trigger.
     */
    protected function matchesTrigger(Flow $flow, string $inboundText, Conversation $conversation): bool
    {
        $triggerType = $flow->trigger_type;
        $triggerValue = trim(strtolower((string) ($flow->trigger_value ?? '')));
        $lowerText = strtolower($inboundText);

        switch ($triggerType) {
            case 'keyword':
                if (!empty($triggerValue)) {
                    $keywords = array_map('trim', explode(',', $triggerValue));
                    foreach ($keywords as $kw) {
                        if (!empty($kw) && (str_contains($lowerText, $kw) || $lowerText === $kw)) {
                            return true;
                        }
                    }
                }
                $config = $flow->trigger_config ?? [];
                $configKeywords = $config['keywords'] ?? $config['keyword'] ?? [];
                if (is_string($configKeywords)) {
                    $configKeywords = array_map('trim', explode(',', strtolower($configKeywords)));
                }
                if (is_array($configKeywords)) {
                    foreach ($configKeywords as $kw) {
                        if (!empty($kw) && (str_contains($lowerText, $kw) || $lowerText === $kw)) {
                            return true;
                        }
                    }
                }
                return false;

            case 'button_click':
                return !empty($triggerValue) && (str_contains($lowerText, $triggerValue) || $lowerText === $triggerValue);

            case 'new_contact':
                return $conversation->messages()->count() <= 1;

            default:
                return false;
        }
    }

    /**
     * Start a newly triggered flow.
     */
    public function startFlow(Flow $flow, Conversation $conversation, Contact $contact, ?PhoneNumber $phone, string $userInput = ''): void
    {
        $flowData = $flow->flow_json ?: $flow->flow_data ?: [];
        $nodes = $flowData['nodes'] ?? [];

        if (empty($nodes)) {
            return;
        }

        // Create new flow_run
        $run = FlowRun::create([
            'flow_id'         => $flow->id,
            'contact_id'      => $contact->id,
            'conversation_id' => $conversation->id,
            'current_node_id' => $nodes[0]['id'] ?? null,
            'status'          => 'running',
            'started_at'      => now(),
            'collected_data'  => ['trigger_input' => $userInput],
        ]);

        $flow->increment('execution_count');

        $this->processFromNode($run, $flow, $conversation, $contact, $phone, $nodes[0]['id'] ?? null);
    }

    /**
     * Advance an existing running flow based on the user's reply.
     */
    public function advanceFlowRun(FlowRun $run, Flow $flow, Conversation $conversation, Contact $contact, ?PhoneNumber $phone, string $userReply): void
    {
        $flowData = $flow->flow_json ?: $flow->flow_data ?: [];
        $nodes = collect($flowData['nodes'] ?? [])->keyBy('id');
        $edges = $flowData['edges'] ?? [];

        $currentNodeId = $run->current_node_id;
        $currentNode = $nodes->get($currentNodeId);

        if (!$currentNode) {
            $run->update(['status' => 'completed', 'completed_at' => now()]);
            return;
        }

        // If the current node was an Ask Question node, save the response to custom fields!
        $type = $currentNode['type'] ?? '';
        if ($type === 'ask_question' || $type === 'question' || $type === 'input') {
            $config = $currentNode['config'] ?? [];
            $fieldKey = $config['field_key'] ?? $config['custom_field'] ?? $config['variable_name'] ?? 'response';

            $collected = $run->collected_data ?? [];
            $collected[$fieldKey] = $userReply;
            $run->collected_data = $collected;
            $run->save();

            // Sync answer to contact_custom_field_values and contact
            $this->saveCustomFieldAnswer($flow->tenant_id, $contact, $fieldKey, $userReply);
        }

        // Determine next node
        $nextNodeId = $this->determineNextNodeId($currentNode, $edges, $userReply, $run->collected_data ?? []);

        if ($nextNodeId && $nodes->has($nextNodeId)) {
            $this->processFromNode($run, $flow, $conversation, $contact, $phone, $nextNodeId);
        } else {
            $run->update([
                'status'       => 'completed',
                'completed_at' => now(),
            ]);
        }
    }

    /**
     * Process chain of nodes until a question or end of flow is reached.
     */
    protected function processFromNode(FlowRun $run, Flow $flow, Conversation $conversation, Contact $contact, ?PhoneNumber $phone, ?string $startNodeId): void
    {
        $flowData = $flow->flow_json ?: $flow->flow_data ?: [];
        $nodes = collect($flowData['nodes'] ?? [])->keyBy('id');
        $edges = $flowData['edges'] ?? [];

        $currentNodeId = $startNodeId;

        while ($currentNodeId && $nodes->has($currentNodeId)) {
            $node = $nodes->get($currentNodeId);
            $type = $node['type'] ?? '';
            $config = $node['config'] ?? [];

            $run->update(['current_node_id' => $currentNodeId]);

            if ($type === 'send_message' || $type === 'message') {
                $text = $config['message'] ?? $config['text'] ?? '';
                $text = $this->interpolateVariables($text, $contact, $run->collected_data ?? []);
                $imageUrl = $config['image_url'] ?? $config['media_url'] ?? null;
                $mediaType = $config['media_type'] ?? ($imageUrl ? 'image' : null);

                if (!empty($text) || !empty($imageUrl)) {
                    $this->sendOutboundFlowMessage($flow->tenant_id, $conversation, $contact, $phone, $text, $imageUrl, $mediaType);
                }

                $currentNodeId = $this->findNextEdge($edges, $currentNodeId);
            } elseif ($type === 'ask_question' || $type === 'question' || $type === 'input') {
                $questionPrompt = $config['question'] ?? $config['message'] ?? $config['text'] ?? '';
                $questionPrompt = $this->interpolateVariables($questionPrompt, $contact, $run->collected_data ?? []);
                if (!empty($questionPrompt)) {
                    $this->sendOutboundFlowMessage($flow->tenant_id, $conversation, $contact, $phone, $questionPrompt);
                }
                // Pause here and await user's answer!
                return;
            } elseif ($type === 'condition') {
                $nextNodeId = $this->determineNextNodeId($node, $edges, '', $run->collected_data ?? []);
                $currentNodeId = $nextNodeId;
            } elseif ($type === 'human_handoff') {
                $conversation->update(['status' => 'needs_human']);
                $msg = $config['message'] ?? 'A team member has been notified and will assist you shortly.';
                $msg = $this->interpolateVariables($msg, $contact, $run->collected_data ?? []);
                if (!empty($msg)) {
                    $this->sendOutboundFlowMessage($flow->tenant_id, $conversation, $contact, $phone, $msg);
                }
                $run->update(['status' => 'completed', 'completed_at' => now()]);
                return;
            } elseif ($type === 'ai_reply') {
                try {
                    $aiConfig = \App\Models\AIAgentConfig::withoutGlobalScopes()->where('tenant_id', $flow->tenant_id)->first();
                    if ($aiConfig && $aiConfig->is_enabled) {
                        $aiService = app(\App\Services\AI\AIAgentService::class);
                        $reply = $aiService->generateReply($conversation, $aiConfig);
                        if (!empty($reply->text)) {
                            $this->sendOutboundFlowMessage($flow->tenant_id, $conversation, $contact, $phone, $reply->text);
                        }
                    }
                } catch (\Throwable $e) {
                    Log::error('AI reply node execution error in FlowEngine: ' . $e->getMessage());
                }
                $currentNodeId = $this->findNextEdge($edges, $currentNodeId);
            } else {
                $currentNodeId = $this->findNextEdge($edges, $currentNodeId);
            }
        }

        $run->update([
            'status'       => 'completed',
            'completed_at' => now(),
        ]);
    }

    /**
     * Determine next node given conditions and edges.
     */
    protected function determineNextNodeId(array $node, array $edges, string $userReply, array $collectedData): ?string
    {
        $nodeId = $node['id'];
        $type = $node['type'] ?? '';

        if ($type === 'condition') {
            $config = $node['config'] ?? [];
            $fieldKey = $config['field_key'] ?? null;
            $operator = $config['operator'] ?? 'equals';
            $val = strtolower((string) ($config['value'] ?? ''));

            $targetVal = strtolower((string) ($fieldKey ? ($collectedData[$fieldKey] ?? '') : $userReply));

            $matches = match ($operator) {
                'contains' => str_contains($targetVal, $val),
                'not_equals' => $targetVal !== $val,
                default => $targetVal === $val,
            };

            $handle = $matches ? 'true' : 'false';
            $edge = collect($edges)->first(function ($e) use ($nodeId, $handle) {
                return ($e['from'] ?? $e['source'] ?? '') === $nodeId &&
                       (($e['handle'] ?? $e['sourceHandle'] ?? '') === $handle || ($e['label'] ?? '') === $handle);
            });

            if ($edge) {
                return $edge['to'] ?? $edge['target'] ?? null;
            }
        }

        return $this->findNextEdge($edges, $nodeId);
    }

    protected function findNextEdge(array $edges, string $nodeId): ?string
    {
        $edge = collect($edges)->first(function ($e) use ($nodeId) {
            return ($e['from'] ?? $e['source'] ?? '') === $nodeId;
        });

        return $edge ? ($edge['to'] ?? $edge['target'] ?? null) : null;
    }

    /**
     * Interpolate variables like {{name}} or {{city}} from contact and collected data.
     */
    protected function interpolateVariables(string $text, Contact $contact, array $collectedData): string
    {
        $text = str_replace('{{name}}', $contact->name ?: 'there', $text);
        $text = str_replace('{{phone}}', $contact->phone ?: '', $text);

        foreach ($collectedData as $k => $v) {
            if (is_scalar($v)) {
                $text = str_replace("{{{$k}}}", (string) $v, $text);
            }
        }

        return $text;
    }

    /**
     * Save collected answer into contact_custom_fields & contact_custom_field_values.
     */
    protected function saveCustomFieldAnswer(int $tenantId, Contact $contact, string $fieldKey, string $value): void
    {
        try {
            // Find or create field definition
            $defId = DB::table('contact_custom_fields')
                ->where('tenant_id', $tenantId)
                ->where('field_key', $fieldKey)
                ->value('id');

            if (!$defId) {
                $defId = DB::table('contact_custom_fields')->insertGetId([
                    'tenant_id'   => $tenantId,
                    'field_key'   => $fieldKey,
                    'field_label' => ucfirst(str_replace('_', ' ', $fieldKey)),
                    'field_type'  => 'text',
                    'created_at'  => now(),
                    'updated_at'  => now(),
                ]);
            }

            // Upsert custom field value
            DB::table('contact_custom_field_values')->updateOrInsert(
                ['contact_id' => $contact->id, 'field_id' => $defId],
                ['value' => $value, 'updated_at' => now()]
            );

            // Also keep contact JSON custom_fields updated
            $custom = $contact->custom_fields ?? [];
            if (is_string($custom)) {
                $custom = json_decode($custom, true) ?: [];
            }
            $custom[$fieldKey] = $value;
            $contact->update(['custom_fields' => $custom]);
        } catch (\Throwable $e) {
            Log::error('Failed to sync flow collected answer to custom fields: ' . $e->getMessage());
        }
    }

    /**
     * Send outbound flow message respecting 24h customer service window (supports image/media + caption).
     */
    protected function sendOutboundFlowMessage(int $tenantId, Conversation $conversation, Contact $contact, ?PhoneNumber $phone, string $text, ?string $imageUrl = null, ?string $mediaType = null): void
    {
        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if (!$phone) {
            $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->where('is_primary', true)->first()
                ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        }

        $type = !empty($imageUrl) ? ($mediaType ?: 'image') : 'text';
        $content = !empty($imageUrl)
            ? ['media_url' => $imageUrl, 'url' => $imageUrl, 'caption' => $text, 'text' => $text]
            : ['text' => $text];

        $outboundMsg = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id'       => $tenantId,
            'wamid'           => 'flow_' . uniqid(),
            'direction'       => 'outbound',
            'type'            => $type,
            'content'         => $content,
            'status'          => 'sent',
            'sender_type'     => 'bot',
            'sent_at'         => now(),
        ]);

        if ($waba && $phone && $contact->phone) {
            try {
                $api = app(WhatsAppAPIService::class);
                if (!empty($imageUrl)) {
                    $res = $api->sendMediaMessage($waba, $phone, $contact->phone, $type, $imageUrl, $text);
                } else {
                    $res = $api->sendTextMessage($waba, $phone, $contact->phone, $text);
                }
                $wamid = $res['messages'][0]['id'] ?? $outboundMsg->wamid;
                $outboundMsg->update(['wamid' => $wamid]);
            } catch (\Throwable $e) {
                Log::warning('Flow WhatsApp outbound message send error: ' . $e->getMessage());
            }
        }

        $preview = !empty($imageUrl) ? ($text ? "📷 [Image] {$text}" : '📷 [Image]') : substr($text, 0, 100);
        $conversation->update([
            'last_message_at'      => now(),
            'last_message_preview' => $preview,
        ]);

        try {
            broadcast(new \App\Events\MessageReceived($conversation->id, $outboundMsg->fresh()->toArray(), $tenantId));
            broadcast(new \App\Events\ConversationUpdated($conversation, $tenantId));
        } catch (\Throwable $e) {
            // broadcast fallback
        }
    }
}
