<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Message;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MessageApiController extends Controller
{
    public function liveFeed(Request $request): JsonResponse
    {
        $query = Message::query()
            ->with([
                'conversation.contact:id,name,phone',
                'tenant:id,name,business_name',
            ])
            ->orderByDesc('id');

        if ($request->filled('since_id')) {
            $sinceId = (int) $request->input('since_id');
            $query->where('id', '>', $sinceId);
        }

        $messages = $query->limit(50)->get();

        return response()->json([
            'data' => $messages->map(function (Message $msg) {
                return [
                    'id' => $msg->id,
                    'wamid' => $msg->wamid,
                    'direction' => $msg->direction,
                    'type' => $msg->type,
                    'content' => is_array($msg->content)
                        ? ($msg->content['text'] ?? ($msg->content['message'] ?? (isset($msg->content['template_name']) ? ('[Template: ' . $msg->content['template_name'] . ']') : json_encode($msg->content))))
                        : (string) ($msg->content ?? ''),
                    'raw_content' => $msg->content,
                    'status' => $msg->status,
                    'sender_type' => $msg->sender_type,
                    'is_template' => $msg->is_template,
                    'created_at' => $msg->created_at,
                    'contact_name' => $msg->conversation?->contact?->name,
                    'contact_phone' => $msg->conversation?->contact?->phone,
                    'tenant_name' => $msg->tenant?->name,
                    'tenant_business_name' => $msg->tenant?->business_name,
                ];
            }),
        ]);
    }
}
