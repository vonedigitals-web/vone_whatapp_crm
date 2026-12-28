<?php

namespace App\Services\WhatsApp;

use App\Models\Message;
use App\Models\Conversation;
use App\Models\Contact;
use App\Models\PhoneNumber;
use App\Models\Tenant;
use App\Events\MessageReceived;
use App\Events\ConversationUpdated;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class WebhookProcessor
{
    /**
     * Process a Meta webhook payload for a tenant.
     */
    public function process(int $tenantId, array $payload): void
    {
        foreach ($payload['entry'] ?? [] as $entry) {
            foreach ($entry['changes'] ?? [] as $change) {
                $value = $change['value'] ?? [];
                $field = $change['field'] ?? '';

                if ($field === 'messages') {
                    $this->handleMessages($tenantId, $value);
                } elseif ($field === 'message_template_status_update') {
                    $this->handleTemplateStatusUpdate($tenantId, $value);
                } elseif ($field === 'account_update') {
                    $this->handleAccountUpdate($tenantId, $value);
                }
            }
        }
    }

    /**
     * Handle incoming messages array.
     */
    protected function handleMessages(int $tenantId, array $value): void
    {
        foreach ($value['messages'] ?? [] as $msg) {
            $this->handleInbound($tenantId, $value, $msg);
        }

        foreach ($value['statuses'] ?? [] as $status) {
            $this->handleStatuses($tenantId, $status);
        }
    }

    /**
     * Process a single inbound message.
     */
    protected function handleInbound(int $tenantId, array $value, array $msg): void
    {
        $phoneNumberId = $value['metadata']['phone_number_id'] ?? null;
        $displayPhone = $value['contacts'][0]['wa_id'] ?? null;
        $customerPhone = $msg['from'] ?? null;
        $wamid = $msg['id'] ?? null;
        $timestamp = $msg['timestamp'] ?? null;

        if (!$customerPhone || !$wamid) {
            return;
        }

        DB::transaction(function () use ($tenantId, $customerPhone, $wamid, $phoneNumberId, $displayPhone, $msg, $timestamp, $value) {
            // Guard against duplicate webhook delivery.
            if (Message::where('wamid', $wamid)->exists()) {
                return;
            }

            // Find or create the contact, matching with or without '+'
            $cleanPhone = preg_replace('/[^0-9]/', '', (string)$customerPhone);
            $plusPhone = '+' . $cleanPhone;
            $contact = Contact::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where(function ($q) use ($cleanPhone, $plusPhone) {
                    $q->where('phone', $cleanPhone)
                      ->orWhere('phone', $plusPhone);
                })
                ->first();

            if (!$contact) {
                $contact = Contact::create([
                    'tenant_id' => $tenantId,
                    'phone'     => $plusPhone,
                    'name'      => $value['contacts'][0]['profile']['name'] ?? $plusPhone,
                    'source'    => 'whatsapp',
                ]);
            }

            // Find or create the conversation.
            $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)
                ->where('phone_number_id', (string)$phoneNumberId)
                ->first()
                ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

            $conversation = Conversation::withoutGlobalScopes()->firstOrCreate(
                ['tenant_id' => $tenantId, 'contact_id' => $contact->id],
                ['phone_number_id' => $phone?->id, 'status' => 'open']
            );

            if ($phone && !$conversation->phone_number_id) {
                $conversation->update(['phone_number_id' => $phone->id]);
            }

            $isNewConversation = $conversation->wasRecentlyCreated || !$conversation->assigned_agent_id;
            if ($isNewConversation) {
                $this->autoAssignConversation($tenantId, $conversation);
            }

            // Extend the 24h customer service window on every inbound message.
            $conversation->update([
                'customer_service_window'  => now()->addHours(config('whatsapp.conversation_window_hours', 24)),
                'last_customer_message_at' => $timestamp ? now()->setTimestamp($timestamp) : now(),
                'last_message_at'          => $timestamp ? now()->setTimestamp($timestamp) : now(),
            ]);

            // Extract content by message type.
            $type = $msg['type'] ?? 'unknown';
            $content = $this->extractContent($type, $msg);

            $message = Message::create([
                'conversation_id' => $conversation->id,
                'tenant_id'       => $tenantId,
                'wamid'           => $wamid,
                'direction'       => 'inbound',
                'type'            => $type,
                'content'         => $content,
                'status'          => 'delivered',
                'sender_type'     => 'customer',
                'sent_at'         => $timestamp ? now()->setTimestamp($timestamp) : now(),
            ]);

            // If this is a native WhatsApp Catalog order message, create order and items
            if ($type === 'order' && !empty($content['product_items'])) {
                try {
                    $totalAmt = 0;
                    $order = \App\Models\Order::create([
                        'tenant_id'       => $tenantId,
                        'contact_id'      => $contact->id,
                        'conversation_id' => $conversation->id,
                        'status'          => 'pending',
                        'total_amount'    => 0,
                        'currency'        => $content['product_items'][0]['currency'] ?? 'INR',
                    ]);

                    foreach ($content['product_items'] as $item) {
                        $pId = $item['product_retailer_id'] ?? null;
                        $product = \App\Models\Product::where('tenant_id', $tenantId)
                            ->where(function ($q) use ($pId) {
                                $q->where('meta_catalog_product_id', $pId)->orWhere('id', $pId);
                            })->first();

                        $qty = (int) ($item['quantity'] ?? 1);
                        $unitPrice = (float) ($item['item_price'] ?? ($product?->price ?? 0));
                        $totalAmt += ($qty * $unitPrice);

                        \App\Models\OrderItem::create([
                            'order_id'     => $order->id,
                            'product_id'   => $product?->id,
                            'product_name' => $product?->name ?? "Product #{$pId}",
                            'quantity'     => $qty,
                            'unit_price'   => $unitPrice,
                        ]);
                    }

                    $order->update(['total_amount' => $totalAmt]);
                } catch (\Throwable $e) {
                    Log::error('Failed to create order from WhatsApp order message: ' . $e->getMessage());
                }
            }

            // Check for Opt-Out / Opt-In keywords (STOP, UNSUBSCRIBE, START)
            $rawText = is_string($content) ? $content : ($content['text'] ?? ($content['button_payload'] ?? ($content['payload'] ?? '')));
            $cleanUpper = strtoupper(trim((string)$rawText));
            if (in_array($cleanUpper, ['STOP', 'UNSUBSCRIBE', 'OPT OUT', 'OPTOUT', 'STOPPROMO', 'CANCEL'])) {
                $contact->update([
                    'is_opted_out'   => true,
                    'opted_out_at'   => now(),
                    'opt_out_date'   => now(),
                    'opt_in_status'  => 'opted_out',
                ]);
            } elseif (in_array($cleanUpper, ['START', 'UNSTOP', 'RESUME', 'SUBSCRIBE', 'OPTIN'])) {
                $contact->update([
                    'is_opted_out'   => false,
                    'opt_in_date'    => now(),
                    'opt_in_status'  => 'opted_in',
                ]);
            }

            $conversation->update([
                'last_message_preview' => $this->preview($message),
                'last_message_at'      => $message->sent_at,
            ]);

            $conversation->increment('unread_count');

            try {
                broadcast(new MessageReceived($conversation->id, $message->toArray(), $tenantId));
                broadcast(new ConversationUpdated($conversation, $tenantId));
            } catch (\Throwable $e) {
                Log::warning('Broadcast event notification note: ' . $e->getMessage());
            }

            // 1. Check & trigger active Flow Automations
            $flowHandled = false;
            try {
                $flowEngine = app(\App\Services\Flow\FlowEngine::class);
                $flowHandled = $flowEngine->handleInbound($tenantId, $conversation, $message, $contact, $phone);
            } catch (\Throwable $e) {
                Log::error('FlowEngine error on inbound message: ' . $e->getMessage());
            }

            // 2. Trigger AI Auto-Reply if no flow matched and conversation is in bot mode
            if (!$flowHandled) {
                $this->triggerAIAutoReply($tenantId, $conversation, $message, $contact, $phone);
            }
        });
    }

    /**
     * Extract structured message content per type.
     */
    protected function extractContent(string $type, array $msg): array
    {
        return match ($type) {
            'text' => ['text' => $msg['text']['body'] ?? ''],
            'image' => [
                'media_id' => $msg['image']['id'] ?? null,
                'mime_type' => $msg['image']['mime_type'] ?? null,
                'url' => $msg['image']['url'] ?? null,
                'caption' => $msg['image']['caption'] ?? null,
            ],
            'video' => [
                'media_id' => $msg['video']['id'] ?? null,
                'mime_type' => $msg['video']['mime_type'] ?? null,
                'url' => $msg['video']['url'] ?? null,
            ],
            'audio' => [
                'media_id' => $msg['audio']['id'] ?? null,
                'mime_type' => $msg['audio']['mime_type'] ?? null,
                'url' => $msg['audio']['url'] ?? null,
            ],
            'document' => [
                'media_id' => $msg['document']['id'] ?? null,
                'filename' => $msg['document']['filename'] ?? null,
                'mime_type' => $msg['document']['mime_type'] ?? null,
                'url' => $msg['document']['url'] ?? null,
            ],
            'location' => [
                'latitude' => $msg['location']['latitude'] ?? null,
                'longitude' => $msg['location']['longitude'] ?? null,
                'name' => $msg['location']['name'] ?? null,
                'address' => $msg['location']['address'] ?? null,
            ],
            'button' => [
                'text' => $msg['button']['text'] ?? null,
                'payload' => $msg['button']['payload'] ?? null,
            ],
            'order' => [
                'catalog_id'    => $msg['order']['catalog_id'] ?? null,
                'text'          => $msg['order']['text'] ?? null,
                'product_items' => $msg['order']['product_items'] ?? [],
            ],
            'interactive' => $this->extractInteractive($msg['interactive'] ?? []),
            'contacts' => $msg['contacts'] ?? [],
            default => [],
        };
    }

    protected function extractInteractive(array $interactive): array
    {
        $type = $interactive['type'] ?? null;

        return match ($type) {
            'button_reply' => [
                'type' => 'button_reply',
                'title' => $interactive['button_reply']['title'] ?? null,
                'id' => $interactive['button_reply']['id'] ?? null,
            ],
            'list_reply' => [
                'type' => 'list_reply',
                'title' => $interactive['list_reply']['title'] ?? null,
                'id' => $interactive['list_reply']['id'] ?? null,
                'description' => $interactive['list_reply']['description'] ?? null,
            ],
            default => ['type' => $type ?? 'unknown'],
        };
    }

    /**
     * Update delivery/read status callbacks.
     */
    protected function handleStatuses(int $tenantId, array $status): void
    {
        $wamid = $status['id'] ?? null;
        if (!$wamid) {
            return;
        }

        $message = Message::where('tenant_id', $tenantId)->where('wamid', $wamid)->first();
        if (!$message) {
            return;
        }

        $statusType = $status['status'] ?? null;
        $statusMap = [
            'sent' => ['sent', 'sent_at'],
            'delivered' => ['delivered', 'delivered_at'],
            'read' => ['read', 'read_at'],
            'failed' => ['failed', null],
        ];

        if (isset($statusMap[$statusType])) {
            [$dbStatus, $timeColumn] = $statusMap[$statusType];
            $update = ['status' => $dbStatus];
            if ($timeColumn) {
                $update[$timeColumn] = now();
            }
            if ($statusType === 'failed') {
                $errorCode = $status['errors'][0]['code'] ?? null;
                $errorMsg = $status['errors'][0]['message'] ?? ($status['errors'][0]['title'] ?? 'Message failed to send');
                $update['failure_reason'] = ($errorCode ? "Error {$errorCode}: " : '') . $errorMsg;
            }
            $message->update($update);

            // Synchronize broadcast_recipients and broadcasts module tables
            try {
                $bcastRecipient = DB::table('broadcast_recipients')->where('message_id', $message->id)->first();
                if ($bcastRecipient) {
                    $recUpdate = [
                        'status'     => $dbStatus,
                        'updated_at' => now(),
                    ];
                    if ($statusType === 'failed') {
                        $recUpdate['failure_reason'] = $message->failure_reason;
                        DB::table('broadcasts')->where('id', $bcastRecipient->broadcast_id)->increment('failed_count');
                    } elseif ($statusType === 'delivered') {
                        DB::table('broadcasts')->where('id', $bcastRecipient->broadcast_id)->increment('delivered_count');
                    } elseif ($statusType === 'read') {
                        DB::table('broadcasts')->where('id', $bcastRecipient->broadcast_id)->increment('read_count');
                    }
                    DB::table('broadcast_recipients')->where('id', $bcastRecipient->id)->update($recUpdate);
                }
            } catch (\Throwable $e) {
                Log::warning('Failed updating broadcast recipient status from webhook: ' . $e->getMessage());
            }

            if ($statusType === 'delivered' && !empty($message->template_name)) {
                \App\Models\Campaign::withoutGlobalScopes()
                    ->where('tenant_id', $tenantId)
                    ->where('status', 'completed')
                    ->latest()
                    ->first()
                    ?->increment('delivered_count');
            }

            if ($statusType === 'read' && !empty($message->template_name)) {
                \App\Models\Campaign::withoutGlobalScopes()
                    ->where('tenant_id', $tenantId)
                    ->where('status', 'completed')
                    ->latest()
                    ->first()
                    ?->increment('read_count');
            }
        }
    }

    /**
     * Sync template approval status when Meta sends status updates.
     */
    protected function handleTemplateStatusUpdate(int $tenantId, array $value): void
    {
        $status = strtoupper($value['event'] ?? ($value['status'] ?? ''));
        $metaTemplateId = $value['message_template_id'] ?? null;
        $templateName = $value['message_template_name'] ?? ($value['name'] ?? null);
        $language = $value['message_template_language'] ?? ($value['language'] ?? null);
        $reason = $value['reason'] ?? ($value['rejected_reason'] ?? null);

        $normalizedStatus = match ($status) {
            'APPROVED', 'ACTIVE', 'REINSTATED' => 'approved',
            'REJECTED', 'FAILED' => 'rejected',
            'PAUSED' => 'paused',
            'DISABLED' => 'disabled',
            default => 'pending',
        };

        // 1. Try matching directly by Meta template ID (most reliable across tenants)
        $template = null;
        if ($metaTemplateId) {
            $template = \App\Models\Template::withoutGlobalScopes()
                ->where('meta_template_id', (string) $metaTemplateId)
                ->first();
        }

        // 2. Fallback to matching by tenant and template name
        if (!$template && $templateName) {
            $query = \App\Models\Template::withoutGlobalScopes()
                ->where('name', $templateName);

            if ($tenantId > 0) {
                $query->where('tenant_id', $tenantId);
            }

            if ($language) {
                $hasLang = (clone $query)->where('language', $language)->exists();
                if ($hasLang) {
                    $query->where('language', $language);
                }
            }

            $template = $query->first();
        }

        if ($template) {
            $enumMetaStatus = match ($status) {
                'APPROVED', 'ACTIVE', 'REINSTATED' => 'APPROVED',
                'REJECTED', 'FAILED' => 'REJECTED',
                default => 'PENDING',
            };

            $template->update([
                'meta_status'      => $enumMetaStatus,
                'status'           => $normalizedStatus,
                'rejection_reason' => $reason,
                'meta_template_id' => $metaTemplateId ? (string)$metaTemplateId : $template->meta_template_id,
            ]);
            Log::info("Template status updated via Meta webhook", [
                'template_id' => $template->id,
                'name'        => $template->name,
                'meta_status' => $status,
                'status'      => $normalizedStatus,
            ]);
        }
    }

    /**
     * React to account updates (quality rating changes etc).
     */
    protected function handleAccountUpdate(int $tenantId, array $value): void
    {
        Log::info('Meta account update received', [
            'tenant_id' => $tenantId,
            'event' => $value['event'] ?? null,
        ]);
    }

    protected function preview(Message $message): string
    {
        $content = $message->content ?? [];
        return match ($message->type) {
            'text' => $content['text'] ?? '',
            'image' => '📷 Image',
            'video' => '🎬 Video',
            'audio' => '🎵 Audio',
            'document' => '📄 ' . ($content['filename'] ?? 'Document'),
            'location' => '📍 Location',
            default => $message->type,
        };
    }

    /**
     * Trigger autonomous AI Auto-Reply via Groq LPU API and Meta Cloud API.
     * Fully template-aware: When a customer responds to a broadcast or template (e.g. "what is that?"),
     * the AI answers specifically about the template offer/content.
     */
    protected function triggerAIAutoReply(int $tenantId, Conversation $conversation, Message $message, Contact $contact, ?PhoneNumber $phone): void
    {
        if (!in_array($message->type, ['text', 'button', 'interactive', 'image'])) {
            return;
        }

        if ($conversation->status === 'needs_human' || $conversation->chat_mode === 'human' || $conversation->chat_mode === 'manual' || $conversation->chat_mode === 'off') {
            Log::info("AI Auto-reply skipped for conversation {$conversation->id}: mode is {$conversation->chat_mode}, status is {$conversation->status}");
            return;
        }

        $customerText = $message->content['text'] 
            ?? $message->content['button_reply']['title'] 
            ?? $message->content['title'] 
            ?? $message->content['button']['text'] 
            ?? $message->content['caption']
            ?? '';

        if (empty(trim($customerText)) && $message->type === 'image') {
            $customerText = 'Customer sent an image';
        }

        if (empty(trim($customerText))) {
            return;
        }

        $aiConfig = \App\Models\AIAgentConfig::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if ($aiConfig && !$aiConfig->is_enabled) {
            return;
        }

        // 0. CHECK 24h SERVICE WINDOW: If expired, send fallback template instead of AI text reply
        $windowEnd = $conversation->customer_service_window;
        if (!$windowEnd) {
            $windowEnd = $conversation->last_customer_message_at
                ? $conversation->last_customer_message_at->copy()->addHours(config('whatsapp.conversation_window_hours', 24))
                : null;
        }
        $isWithinWindow = $windowEnd && now()->lessThan($windowEnd);

        if (!$isWithinWindow && !empty($aiConfig?->auto_reply_template_id)) {
            try {
                $fallbackTemplate = \App\Models\Template::withoutGlobalScopes()
                    ->where('id', $aiConfig->auto_reply_template_id)
                    ->where('tenant_id', $tenantId)
                    ->whereIn('status', ['APPROVED', 'approved'])
                    ->first();

                if ($fallbackTemplate) {
                    $this->sendTemplateAutoReply($tenantId, $conversation, $contact, $phone, $fallbackTemplate);
                    Log::info("AI auto-reply: 24h window expired, sent fallback template '{$fallbackTemplate->name}' to conversation {$conversation->id}");
                    return;
                }
            } catch (\Throwable $e) {
                Log::error("AI auto-reply: Failed to send fallback template for conversation {$conversation->id}: " . $e->getMessage());
            }
        }

        // 1. Check message against auto_handoff_keywords
        $rawKw = $aiConfig?->auto_handoff_keywords ?? ['talk to human', 'human', 'agent', 'support', 'representative'];
        $handoffKeywords = is_array($rawKw) ? $rawKw : explode(',', (string)$rawKw);
        $lower = strtolower($customerText);
        foreach ($handoffKeywords as $kw) {
            $trimmed = trim($kw);
            if (!empty($trimmed) && str_contains($lower, strtolower($trimmed))) {
                $conversation->update([
                    'status' => 'needs_human',
                ]);
                $handoffMsg = $aiConfig?->handoff_message ?: "Let me connect you with a team member. An agent will reply shortly! 👤";
                $this->sendOutboundWhatsApp($tenantId, $conversation, $contact, $phone, $handoffMsg, 'system');
                return;
            }
        }

        $apiKey = env('GROQ_API_KEY') ?: config('services.groq.api_key');
        if (!$apiKey) {
            return;
        }

        $model = $aiConfig?->model ?? 'llama-3.3-70b-versatile';
        $systemPrompt = $aiConfig?->system_prompt ?? "You are a helpful customer support assistant for our WhatsApp business. Answer questions concisely and politely.";
        if (!empty($aiConfig?->business_context)) {
            $systemPrompt .= "\n\nBusiness Context & FAQs:\n" . $aiConfig->business_context;
        }

        // 2. TEMPLATE CONTEXT RESOLUTION: Detect all tenant templates + last sent template
        $tenantTemplates = \App\Models\Template::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->whereIn('status', ['APPROVED', 'approved'])
            ->get();

        if ($tenantTemplates->isNotEmpty()) {
            $systemPrompt .= "\n\n=== ACTIVE BUSINESS PROMOTIONS & APPROVED TEMPLATES ===";
            foreach ($tenantTemplates as $tt) {
                $systemPrompt .= "\n• Template [{$tt->name}] ({$tt->category}): \"{$tt->body_text}\"";
                if (!empty($tt->footer_text)) {
                    $systemPrompt .= " (Footer: {$tt->footer_text})";
                }
            }
        }

        $lastTemplate = null;
        $renderedTemplateBody = null;
        $templateButtons = [];

        // Check recent outbound messages in this conversation
        $lastTmplMsg = Message::withoutGlobalScopes()
            ->where('conversation_id', $conversation->id)
            ->where('tenant_id', $tenantId)
            ->where('direction', 'outbound')
            ->where(function ($q) {
                $q->where('type', 'template')
                  ->orWhere('is_template', true)
                  ->orWhereNotNull('template_name');
            })
            ->latest('id')
            ->first();

        if ($lastTmplMsg) {
            $tmplName = $lastTmplMsg->template_name 
                ?? ($lastTmplMsg->content['template_name'] ?? null);
            $lastTemplate = \App\Models\Template::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->when($tmplName, fn($q) => $q->where('name', $tmplName))
                ->first();
            $renderedTemplateBody = $lastTmplMsg->content['text'] ?? ($lastTemplate?->body_text ?? null);
            $templateButtons = $lastTemplate?->buttons ?? [];
        }

        // If not found in conversation messages, check recent broadcast recipients
        if (!$lastTemplate) {
            $recentBroadcast = DB::table('broadcast_recipients')
                ->join('broadcasts', 'broadcasts.id', '=', 'broadcast_recipients.broadcast_id')
                ->where('broadcast_recipients.contact_id', $contact->id)
                ->orderByDesc('broadcast_recipients.id')
                ->select('broadcasts.template_id', 'broadcasts.template_name')
                ->first();
            if ($recentBroadcast) {
                $lastTemplate = \App\Models\Template::withoutGlobalScopes()
                    ->where('tenant_id', $tenantId)
                    ->where(function ($q) use ($recentBroadcast) {
                        if ($recentBroadcast->template_id) $q->where('id', $recentBroadcast->template_id);
                        if ($recentBroadcast->template_name) $q->orWhere('name', $recentBroadcast->template_name);
                    })
                    ->first();
                $renderedTemplateBody = $lastTemplate?->body_text;
                $templateButtons = $lastTemplate?->buttons ?? [];
            }
        }

        // Inject template details and specific instructions into AI system prompt
        if ($lastTemplate || !empty($renderedTemplateBody)) {
            $tName = $lastTemplate?->name ?? 'Recent Campaign Offer';
            $tCategory = $lastTemplate?->category ?? 'marketing';
            $tBody = $renderedTemplateBody ?: $lastTemplate?->body_text;
            $tFooter = $lastTemplate?->footer_text;
            $tHeader = $lastTemplate?->header_content;

            $btnStr = '';
            if (!empty($templateButtons) && is_array($templateButtons)) {
                $btnLabels = array_filter(array_map(fn($b) => $b['text'] ?? null, $templateButtons));
                if (!empty($btnLabels)) {
                    $btnStr = "\nTemplate Buttons: " . implode(', ', $btnLabels);
                }
            }

            $templateContext = "\n\n=== RECENT WHATSAPP TEMPLATE MESSAGE SENT TO THIS CUSTOMER ===";
            $templateContext .= "\nTemplate Name: {$tName} ({$tCategory})";
            if (!empty($tHeader)) {
                $templateContext .= "\nHeader: {$tHeader}";
            }
            $templateContext .= "\nMessage Content Sent: \"{$tBody}\"";
            if (!empty($tFooter)) {
                $templateContext .= "\nFooter: {$tFooter}";
            }
            if (!empty($btnStr)) {
                $templateContext .= $btnStr;
            }
            $templateContext .= "\n\nIMPORTANT AUTO-REPLY INSTRUCTION FOR TEMPLATE INQUIRIES:";
            $templateContext .= "\nThe customer recently received the WhatsApp template offer above (or may have clicked one of its buttons or sent 'hi').";
            $templateContext .= "\n1. Explain the specific offer/campaign clearly, enthusiastically, and politely based on the template details above.";
            $templateContext .= "\n2. Highlight key details (discount percentage, free consultation, promo code, validity, or instructions).";
            $templateContext .= "\n3. Guide them on the next step to redeem or proceed (e.g. reply with questions, book slot, visit website).";
            $templateContext .= "\n4. Keep your reply friendly, helpful, and concise (under 3-4 sentences). DO NOT say you don't know what they mean, and DO NOT trigger [HANDOFF] when they ask about this template offer!";
            $templateContext .= "\n=== END RECENT TEMPLATE CONTEXT ===";

            $systemPrompt .= $templateContext;
        }

        $systemPrompt .= "\n\nGeneral Instruction: Answer clearly and helpfully. If the customer explicitly requests to speak to a real person, reply with '[HANDOFF]' followed by a brief polite explanation.";

        $maxContext = (int) ($aiConfig?->max_context_messages ?? 8);
        $recentMessages = Message::withoutGlobalScopes()
            ->where('conversation_id', $conversation->id)
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->limit($maxContext)
            ->get()
            ->reverse();

        $groqMessages = [
            ['role' => 'system', 'content' => $systemPrompt],
        ];

        $customerName = $contact->name ?: 'Customer';

        foreach ($recentMessages as $m) {
            $content = $m->content;
            $text = is_string($content) ? $content : ($content['text'] ?? $content['caption'] ?? null);

            // If this is a template message with missing text, fill it with rendered/template text
            if (empty($text) && ($m->type === 'template' || $m->is_template || !empty($m->template_name))) {
                $text = $renderedTemplateBody ?: ($lastTemplate?->body_text ?? "Offer Template: " . ($m->template_name ?? 'Update'));
            }

            if ($text) {
                $role = in_array($m->sender_type, ['ai', 'bot', 'agent', 'system']) || $m->direction === 'outbound' ? 'assistant' : 'user';
                $groqMessages[] = [
                    'role' => $role,
                    'content' => $role === 'user' ? "{$customerName}: {$text}" : $text,
                ];
            }
        }

        try {
            $response = \Illuminate\Support\Facades\Http::withHeaders([
                'Authorization' => "Bearer {$apiKey}",
                'Content-Type'  => 'application/json',
            ])->timeout(12)->post('https://api.groq.com/openai/v1/chat/completions', [
                'model'       => $model,
                'messages'    => $groqMessages,
                'temperature' => (float) ($aiConfig?->temperature ?? 0.7),
                'max_tokens'  => (int) ($aiConfig?->max_tokens ?? 400),
            ]);

            if ($response->successful()) {
                $aiReply = $response->json('choices.0.message.content');
                if (!empty($aiReply)) {
                    if (str_contains($aiReply, '[HANDOFF]')) {
                        // Low confidence: trigger human handoff
                        $conversation->update(['status' => 'needs_human']);
                        $handoffNotice = $aiConfig?->handoff_message ?: "Let me connect you with a team member to assist you with this.";
                        $this->sendOutboundWhatsApp($tenantId, $conversation, $contact, $phone, $handoffNotice, 'system');
                    } else {
                        // Determine image to send based on auto_reply_image_mode setting
                        $isGreeting = preg_match('/\b(hi|hello|hey|namaste|good morning|good afternoon|good evening)\b/i', $customerText);
                        $imageMode = $aiConfig?->auto_reply_image_mode ?? 'greeting_only';
                        $autoReplyImage = $aiConfig?->auto_reply_image_url ?? null;
                        $welcomeImage = $aiConfig?->welcome_image_url ?? null;

                        $imageUrl = null;
                        if ($imageMode === 'always' && !empty($autoReplyImage)) {
                            // Send auto-reply image with every AI response
                            $imageUrl = $autoReplyImage;
                        } elseif ($imageMode === 'greeting_only' || $imageMode === 'always') {
                            // Send welcome image on greeting, or auto-reply image on greeting if welcome not set
                            if ($isGreeting) {
                                $imageUrl = !empty($welcomeImage) ? $welcomeImage : $autoReplyImage;
                            }
                        }
                        // imageMode === 'never' → $imageUrl stays null

                        $this->sendOutboundWhatsApp($tenantId, $conversation, $contact, $phone, $aiReply, 'ai', $imageUrl);
                    }
                }
            }
        } catch (\Throwable $e) {
            Log::error('AI auto-reply failed: ' . $e->getMessage());
        }
    }

    protected function sendOutboundWhatsApp(int $tenantId, Conversation $conversation, Contact $contact, ?PhoneNumber $phone, string $text, string $senderType = 'bot', ?string $imageUrl = null): void
    {
        $waba = \App\Models\WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if (!$phone) {
            $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->where('is_primary', true)->first()
                ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        }

        $type = !empty($imageUrl) ? 'image' : 'text';
        $content = !empty($imageUrl)
            ? ['media_url' => $imageUrl, 'url' => $imageUrl, 'caption' => $text, 'text' => $text]
            : ['text' => $text];

        $outboundMsg = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id'       => $tenantId,
            'wamid'           => 'auto_' . uniqid(),
            'direction'       => 'outbound',
            'type'            => $type,
            'content'         => $content,
            'status'          => 'sent',
            'sender_type'     => $senderType,
            'sent_at'         => now(),
        ]);

        if ($waba && $phone && $contact->phone) {
            try {
                $api = app(WhatsAppAPIService::class);
                if (!empty($imageUrl)) {
                    $res = $api->sendMediaMessage($waba, $phone, $contact->phone, 'image', $imageUrl, $text);
                } else {
                    $res = $api->sendTextMessage($waba, $phone, $contact->phone, $text);
                }
                $wamid = $res['messages'][0]['id'] ?? $outboundMsg->wamid;
                $outboundMsg->update(['wamid' => $wamid]);
            } catch (\Throwable $e) {
                Log::warning('WhatsApp outbound auto-reply failed: ' . $e->getMessage());
            }
        }

        $preview = !empty($imageUrl) ? ($text ? "📷 [Image] {$text}" : '📷 [Image]') : substr($text, 0, 100);
        $conversation->update([
            'last_message_at'      => now(),
            'last_message_preview' => $preview,
        ]);

        try {
            broadcast(new MessageReceived($conversation->id, $outboundMsg->fresh()->toArray(), $tenantId));
            broadcast(new ConversationUpdated($conversation, $tenantId));
        } catch (\Throwable $e) {
            Log::warning('Broadcast for AI reply note: ' . $e->getMessage());
        }
    }

    /**
     * Send an approved WhatsApp template as auto-reply (used when 24h window is closed).
     * This creates a business-initiated conversation via template message.
     */
    protected function sendTemplateAutoReply(int $tenantId, Conversation $conversation, Contact $contact, ?PhoneNumber $phone, \App\Models\Template $template): void
    {
        $waba = \App\Models\WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if (!$phone) {
            $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->where('is_primary', true)->first()
                ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        }

        // Build content with template details for chat display
        $content = [
            'template_name'     => $template->name,
            'template_category' => $template->category,
            'text'              => $template->body_text ?? null,
            'header_type'       => $template->header_type ?? 'none',
            'header_content'    => $template->header_content ?? null,
        ];

        $outboundMsg = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id'       => $tenantId,
            'wamid'           => 'auto_tmpl_' . uniqid(),
            'direction'       => 'outbound',
            'type'            => 'template',
            'content'         => $content,
            'status'          => 'pending',
            'sender_type'     => 'ai',
            'is_template'     => true,
            'template_name'   => $template->name,
            'template_category' => $template->category,
            'sent_at'         => now(),
        ]);

        if ($waba && $phone && $contact->phone) {
            try {
                $api = app(WhatsAppAPIService::class);
                // Use contact name as {{1}} variable if template has variables
                $variables = [1 => $contact->name ?: 'Customer'];
                $res = $api->sendTemplateMessage($waba, $phone, $contact->phone, $template, $variables);
                $wamid = $res['messages'][0]['id'] ?? $outboundMsg->wamid;
                $outboundMsg->update(['wamid' => $wamid, 'status' => 'sent']);
            } catch (\Throwable $e) {
                $outboundMsg->update([
                    'status'         => 'failed',
                    'failure_reason' => $e->getMessage(),
                ]);
                Log::warning('WhatsApp template auto-reply failed: ' . $e->getMessage());
            }
        }

        $conversation->update([
            'last_message_at'      => now(),
            'last_message_preview' => '📋 [Template] ' . ($template->body_text ? substr($template->body_text, 0, 80) : $template->name),
        ]);

        try {
            broadcast(new MessageReceived($conversation->id, $outboundMsg->fresh()->toArray(), $tenantId));
            broadcast(new ConversationUpdated($conversation, $tenantId));
        } catch (\Throwable $e) {
            Log::warning('Broadcast for template auto-reply note: ' . $e->getMessage());
        }
    }

    /**
     * Auto-assign incoming conversation based on tenant's AssignmentRule.
     */
    protected function autoAssignConversation(int $tenantId, Conversation $conversation): void
    {
        try {
            $rule = \App\Models\AssignmentRule::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where('is_active', true)
                ->first();

            if (!$rule || $rule->strategy === 'manual') {
                return;
            }

            // Find all active, online agents
            $onlineAgents = \App\Models\User::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->where('is_active', true)
                ->where('is_online', true)
                ->get();

            if ($onlineAgents->isEmpty()) {
                return;
            }

            $chosenAgent = null;

            if ($rule->strategy === 'round_robin') {
                $lastId = $rule->last_assigned_agent_id;
                $agentIds = $onlineAgents->pluck('id')->values()->toArray();
                $idx = $lastId ? array_search($lastId, $agentIds) : false;
                
                $nextIdx = ($idx === false || $idx >= count($agentIds) - 1) ? 0 : $idx + 1;
                $chosenAgentId = $agentIds[$nextIdx];
                $chosenAgent = $onlineAgents->firstWhere('id', $chosenAgentId);

                $rule->update(['last_assigned_agent_id' => $chosenAgentId]);
            } elseif ($rule->strategy === 'load_balance') {
                // Agent with minimum open conversations
                $chosenAgent = $onlineAgents->sortBy(function ($agent) use ($tenantId) {
                    return Conversation::withoutGlobalScopes()
                        ->where('tenant_id', $tenantId)
                        ->where('assigned_agent_id', $agent->id)
                        ->where('status', 'open')
                        ->count();
                })->first();
            }

            if ($chosenAgent) {
                $conversation->update(['assigned_agent_id' => $chosenAgent->id]);
            }
        } catch (\Throwable $e) {
            Log::error('Auto-assignment failed: ' . $e->getMessage());
        }
    }
}