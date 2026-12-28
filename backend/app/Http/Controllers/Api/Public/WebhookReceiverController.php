<?php

namespace App\Http\Controllers\Api\Public;

use App\Http\Controllers\Controller;
use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\Tenant;
use App\Services\WhatsApp\MessageSender;
use App\Services\Ai\AiAgentService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class WebhookReceiverController extends Controller
{
    public function handle(Request $request, string $slug)
    {
        return $this->store($request, $slug);
    }

    public function store(Request $request, string $slug)
    {
        $tenant = Tenant::where('slug', $slug)
            ->where('status', 'active')
            ->first();

        if (!$tenant) {
            return response()->json(['message' => 'Tenant not found.'], 404);
        }

        $secret = $request->header('x-webhook-secret');
        if (!$secret || !Hash::check($secret, $tenant->webhook_out_secret)) {
            return response()->json(['message' => 'Unauthorized.'], 401);
        }

        $request->validate([
            'phone'   => 'required|string',
            'message' => 'required|string',
            'type'    => 'sometimes|string|in:text,image,video,document',
            'sender_name' => 'nullable|string',
            'timestamp'   => 'nullable|date',
        ]);

        $contact = Contact::firstOrCreate(
            ['tenant_id' => $tenant->id, 'phone' => $request->phone],
            [
                'name'   => $request->sender_name ?? $request->phone,
                'source' => 'webhook',
                'tags'   => ['webhook'],
            ]
        );

        $conversation = Conversation::firstOrCreate(
            ['tenant_id' => $tenant->id, 'contact_id' => $contact->id],
            [
                'status'  => 'open',
                'channel' => 'webhook',
            ]
        );

        $message = Message::create([
            'tenant_id'       => $tenant->id,
            'conversation_id' => $conversation->id,
            'contact_id'      => $contact->id,
            'direction'       => 'incoming',
            'type'            => $request->get('type', 'text'),
            'content'         => $request->message,
            'status'          => 'received',
            'channel'         => 'webhook',
            'metadata'        => [
                'webhook_timestamp' => $request->timestamp,
                'source_ip'         => $request->ip(),
            ],
        ]);

        try {
            $aiService = new AiAgentService();
            $aiService->dispatchAutoReply($tenant, $conversation, $message);
        } catch (\Exception $e) {
            \Log::warning('AI auto-reply dispatch failed for webhook message', [
                'tenant_id'       => $tenant->id,
                'conversation_id' => $conversation->id,
                'error'           => $e->getMessage(),
            ]);
        }

        return response()->json([
            'data' => [
                'message_id'       => $message->id,
                'conversation_id'  => $conversation->id,
                'contact_id'       => $contact->id,
            ],
        ], 201);
    }
}
