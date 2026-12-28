<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Conversation;
use App\Models\Message;
use App\Services\Inbox\InboxService;
use App\Services\WhatsApp\Exceptions\RequiresTemplateException;
use App\Services\WhatsApp\MessageSender;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ConversationApiController extends Controller
{
    public function index(Request $request, InboxService $inboxService): JsonResponse
    {
        $tenantId = $this->tenantId();

        $filters = $request->only([
            'status',
            'agent_id',
            'labels',
            'search',
            'date_from',
            'date_to',
        ]);

        $conversations = $inboxService->listConversations($tenantId, $filters);

        $data = $conversations->map(function (Conversation $conv) {
            return [
                'id' => $conv->id,
                'status' => $conv->status,
                'contact_name' => $conv->contact?->name,
                'contact_phone' => $conv->contact?->phone,
                'contact_avatar' => $conv->contact?->avatar_url,
                'last_message_preview' => $conv->last_message_preview,
                'unread_count' => $conv->unread_count,
                'last_message_at' => $conv->last_message_at,
                'assigned_agent_name' => $conv->assignedAgent?->name,
                'labels' => $conv->labels,
            ];
        });

        return response()->json(['data' => $data]);
    }

    public function messages(Request $request, int $id): JsonResponse
    {
        $conversation = Conversation::where('tenant_id', $this->tenantId())
            ->findOrFail($id);

        $messages = $conversation->messages()
            ->orderByDesc('created_at')
            ->paginate($request->integer('per_page', 50));

        return response()->json([
            'data' => $messages->items(),
            'meta' => [
                'current_page' => $messages->currentPage(),
                'last_page' => $messages->lastPage(),
                'per_page' => $messages->perPage(),
                'total' => $messages->total(),
            ],
        ]);
    }

    public function sendMessage(Request $request, int $id, MessageSender $sender): JsonResponse
    {
        $request->validate([
            'content' => 'required|string|max:4096',
        ]);

        $conversation = Conversation::where('tenant_id', $this->tenantId())
            ->findOrFail($id);

        $agent = $request->user();

        try {
            $message = $sender->sendToConversation(
                $conversation,
                $request->input('content'),
                $agent
            );
        } catch (RequiresTemplateException $e) {
            return response()->json([
                'error' => 'requires_template',
                'message' => $e->getReason(),
                'conversation_id' => $conversation->id,
            ], 422);
        }

        $conversation->update([
            'last_message_at' => $message->created_at,
            'last_message_preview' => mb_substr($request->input('content'), 0, 100),
        ]);

        return response()->json([
            'data' => $message->fresh(['conversation']),
        ], 201);
    }

    public function tenantId(?\Illuminate\Http\Request $request = null): int
    {
        return parent::tenantId($request);
    }
}
