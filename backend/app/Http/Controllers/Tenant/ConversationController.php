<?php

namespace App\Http\Controllers\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\InternalNote;
use App\Models\Message;
use App\Services\WhatsApp\WhatsAppAPIService;
use App\Models\WABA;
use App\Models\PhoneNumber;
use Illuminate\Http\Request;

class ConversationController extends Controller
{
    public function show(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with([
                'contact:id,name,phone,email,tenant_id',
                'assignedAgent:id,name,email',
            ])
            ->firstOrFail();

        $messages = Message::withoutGlobalScopes()
            ->where('conversation_id', $id)
            ->where('tenant_id', $tenantId)
            ->orderBy('created_at')
            ->paginate($request->get('per_page', 50));

        return response()->json([
            'data' => [
                'conversation' => $conversation,
                'messages'     => $messages->items(),
            ],
            // Also spread directly for flexible frontend consumers
            'conversation' => $conversation,
            'messages'     => $messages->items(),
            'meta' => [
                'current_page' => $messages->currentPage(),
                'last_page'    => $messages->lastPage(),
                'per_page'     => $messages->perPage(),
                'total'        => $messages->total(),
            ],
        ]);
    }

    public function sendMessage(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with('contact')
            ->firstOrFail();

        $text = $request->input('message') ?? $request->input('content') ?? '';
        if (empty(trim($text))) {
            return response()->json(['message' => 'Message cannot be empty.'], 422);
        }

        $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->where('is_primary', true)->first()
            ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

        // Create message in database
        $message = Message::create([
            'conversation_id' => $conversation->id,
            'tenant_id'       => $tenantId,
            'wamid'           => 'temp_' . uniqid(),
            'direction'       => 'outbound',
            'type'            => 'text',
            'content'         => ['text' => $text],
            'status'          => 'pending',
            'sender_type'     => 'agent',
            'agent_id'        => $request->user()?->id,
            'sent_at'         => now(),
        ]);

        if ($waba && $phone && $conversation->contact?->phone) {
            try {
                $api = app(WhatsAppAPIService::class);
                $res = $api->sendTextMessage($waba, $phone, $conversation->contact->phone, $text);
                $wamid = $res['messages'][0]['id'] ?? $message->wamid;
                $message->update(['wamid' => $wamid, 'status' => 'sent']);
            } catch (\Throwable $e) {
                // Keep message in pending/failed state with reason
                $message->update(['status' => 'failed', 'failure_reason' => $e->getMessage()]);
            }
        }

        $conversation->update([
            'last_message_at'      => now(),
            'last_message_preview' => substr($text, 0, 100),
        ]);

        return response()->json([
            'data'    => $message,
            'message' => $message,
        ], 201);
    }

    public function addNote(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $request->validate(['note' => 'required|string']);

        $note = InternalNote::create([
            'tenant_id'      => $tenantId,
            'conversation_id'=> $conversation->id,
            'user_id'        => $request->user()?->id ?? 1,
            'body'           => $request->note,
        ]);

        return response()->json(['data' => $note], 201);
    }

    public function assign(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $userId = $request->input('user_id') ?? $request->input('agent_id') ?? $request->user()?->id;

        $conversation->update([
            'assigned_agent_id' => $userId,
            'status'            => $conversation->status === 'new' ? 'open' : $conversation->status,
        ]);

        return response()->json(['data' => $conversation->fresh('assignedAgent')]);
    }

    public function updateStatus(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $status = $request->input('status', 'open');
        $conversation->update(['status' => $status]);

        return response()->json(['data' => $conversation]);
    }

    public function updateLabels(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        $labels = (array) $request->input('labels', []);
        $conversation->update(['labels' => $labels]);

        return response()->json(['data' => $conversation]);
    }

    public function toggleAIMode(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->firstOrFail();

        if ($request->has('enabled')) {
            $newMode = $request->boolean('enabled') ? 'bot' : 'human';
        } elseif ($request->has('mode')) {
            $newMode = in_array($request->input('mode'), ['bot', 'auto_bot']) ? 'bot' : 'human';
        } else {
            $newMode = ($conversation->chat_mode === 'bot' || $conversation->chat_mode === 'auto_bot') ? 'human' : 'bot';
        }

        $updates = ['chat_mode' => $newMode];
        if ($newMode === 'bot' && $conversation->status === 'needs_human') {
            $updates['status'] = 'open';
        }

        $conversation->update($updates);

        try {
            broadcast(new \App\Events\ConversationUpdated($conversation, $tenantId));
        } catch (\Throwable $e) {}

        return response()->json([
            'chat_mode' => $newMode,
            'is_ai_active' => ($newMode === 'bot' || $newMode === 'auto_bot'),
            'conversation' => $conversation->fresh(['contact', 'assignedAgent']),
        ]);
    }

    public function generateAIReply(Request $request, $id)
    {
        $tenantId = $this->tenantId($request);

        $conversation = Conversation::withoutGlobalScopes()
            ->where('id', $id)
            ->where('tenant_id', $tenantId)
            ->with(['contact'])
            ->firstOrFail();

        // Get AI Config
        $aiConfig = \App\Models\AIAgentConfig::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        $apiKey = env('GROQ_API_KEY') ?: config('services.groq.api_key');
        $model = $aiConfig?->model ?: 'llama-3.3-70b-versatile';
        $systemPrompt = $aiConfig?->system_prompt ?? "You are an AI customer support representative for V ONE DIGITALS. You are communicating with customers over WhatsApp. Be polite, concise, professional, and directly answer questions. Keep replies short suitable for WhatsApp.";

        // Pull last messages
        $recentMessages = Message::withoutGlobalScopes()
            ->where('conversation_id', $id)
            ->where('tenant_id', $tenantId)
            ->orderByDesc('created_at')
            ->limit(8)
            ->get()
            ->reverse();

        $groqMessages = [
            ['role' => 'system', 'content' => $systemPrompt],
        ];

        $customerName = $conversation->contact?->name ?? 'Customer';

        foreach ($recentMessages as $msg) {
            $content = $msg->content;
            $text = is_string($content) ? $content : ($content['text'] ?? ($content['message'] ?? null));
            if ($text) {
                $role = $msg->direction === 'outbound' ? 'assistant' : 'user';
                $groqMessages[] = [
                    'role' => $role,
                    'content' => $role === 'user' ? "{$customerName}: {$text}" : $text,
                ];
            }
        }

        if (count($groqMessages) <= 1) {
            $groqMessages[] = [
                'role' => 'user',
                'content' => "Hi",
            ];
        }

        $replyText = "Hello! How can we assist you today?";
        if ($apiKey) {
            try {
                $response = \Illuminate\Support\Facades\Http::withHeaders([
                    'Authorization' => "Bearer {$apiKey}",
                    'Content-Type'  => 'application/json',
                ])->timeout(10)->post('https://api.groq.com/openai/v1/chat/completions', [
                    'model' => $model,
                    'messages' => $groqMessages,
                    'temperature' => 0.7,
                    'max_tokens' => 250,
                ]);

                if ($response->successful()) {
                    $replyText = $response->json('choices.0.message.content') ?? $replyText;
                }
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Groq AI API error: ' . $e->getMessage());
            }
        }

        $createdMessage = null;
        if ($request->input('send') === true) {
            $waba = WABA::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
            $phone = PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->where('is_primary', true)->first()
                ?? PhoneNumber::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

            $createdMessage = Message::create([
                'conversation_id' => $conversation->id,
                'tenant_id'       => $tenantId,
                'wamid'           => 'ai_' . uniqid(),
                'direction'       => 'outbound',
                'type'            => 'text',
                'content'         => ['text' => $replyText],
                'status'          => 'sent',
                'sender_type'     => 'bot',
                'sent_at'         => now(),
            ]);

            if ($waba && $phone && $conversation->contact?->phone) {
                try {
                    $api = app(WhatsAppAPIService::class);
                    $res = $api->sendTextMessage($waba, $phone, $conversation->contact->phone, $replyText);
                    $wamid = $res['messages'][0]['id'] ?? $createdMessage->wamid;
                    $createdMessage->update(['wamid' => $wamid]);
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::warning('AI reply WhatsApp send error: ' . $e->getMessage());
                }
            }

            $conversation->update([
                'last_message_at'      => now(),
                'last_message_preview' => substr($replyText, 0, 100),
            ]);
        }

        return response()->json([
            'reply'   => $replyText,
            'message' => $createdMessage,
        ]);
    }
}
