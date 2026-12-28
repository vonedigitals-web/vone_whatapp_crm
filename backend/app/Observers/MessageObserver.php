<?php

namespace App\Observers;

use App\Models\AuditLog;
use App\Models\Message;
use Illuminate\Support\Facades\Request;

class MessageObserver
{
    public function created(Message $message): void
    {
        AuditLog::withoutGlobalScopes()->create([
            'tenant_id' => $message->tenant_id,
            'user_id' => $message->agent_id,
            'action' => 'message.created',
            'entity_type' => 'message',
            'entity_id' => $message->id,
            'details' => [
                'conversation_id' => $message->conversation_id,
                'direction' => $message->direction,
                'type' => $message->type,
                'sender_type' => $message->sender_type,
            ],
            'ip_address' => Request::ip(),
        ]);
    }
}
