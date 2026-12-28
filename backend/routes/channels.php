<?php

use App\Models\Conversation;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('tenant.{tenantId}.inbox', function ($user, int $tenantId) {
    return (int) $user->tenant_id === (int) $tenantId;
});

Broadcast::channel('tenant.{tenantId}.conversation.{conversationId}', function ($user, int $tenantId, int $conversationId) {
    if ((int) $user->tenant_id !== (int) $tenantId) {
        return false;
    }

    $assigned = Conversation::withoutGlobalScopes()
        ->where('tenant_id', $tenantId)
        ->where('id', $conversationId)
        ->exists();

    return $assigned;
});
