<?php

namespace App\Services\Inbox;

use App\Models\Conversation;
use App\Models\User;
use App\Models\Tenant;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;

class InboxService
{
    /**
     * List conversations for the inbox with filters.
     */
    public function listConversations(int $tenantId, array $filters = []): Collection
    {
        $query = Conversation::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->with([
                'contact:id,name,phone,email,tenant_id',
                'assignedAgent:id,name',
            ])
            ->orderByDesc('last_message_at');

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['agent_id'])) {
            $query->where('assigned_agent_id', $filters['agent_id']);
        }

        if (!empty($filters['labels'])) {
            $query->whereJsonContains('labels', $filters['labels']);
        }

        if (!empty($filters['search'])) {
            $query->whereHas('contact', function ($q) use ($filters) {
                $q->where('name', 'like', '%' . $filters['search'] . '%')
                  ->orWhere('phone', 'like', '%' . $filters['search'] . '%');
            });
        }

        if (!empty($filters['date_from'])) {
            $query->whereDate('updated_at', '>=', $filters['date_from']);
        }

        if (!empty($filters['date_to'])) {
            $query->whereDate('updated_at', '<=', $filters['date_to']);
        }

        return $query->get();
    }

    /**
     * Assign a conversation to a team member.
     */
    public function assignConversation(Conversation $conversation, ?int $agentId): Conversation
    {
        $conversation->update([
            'assigned_agent_id' => $agentId,
            'status' => 'open',
        ]);

        return $conversation->fresh(['assignedAgent:id,name']);
    }

    /**
     * Auto-assign a conversation using round-robin among online agents.
     */
    public function autoAssign(Conversation $conversation): ?Conversation
    {
        $tenantId = $conversation->tenant_id;
        $agents = User::where('tenant_id', $tenantId)
            ->where('is_active', true)
            ->where('is_online', true)
            ->orderBy('id')
            ->get(['id', 'name', 'max_concurrent_chats']);

        if ($agents->isEmpty()) {
            $conversation->update(['status' => 'pending']);
            return $conversation;
        }

        $selected = null;
        $minLoad = PHP_INT_MAX;

        foreach ($agents as $agent) {
            $active = Conversation::where('tenant_id', $tenantId)
                ->where('assigned_agent_id', $agent->id)
                ->whereIn('status', ['open', 'pending'])
                ->count();

            $max = $agent->max_concurrent_chats ?: 10;

            if ($active < $max && $active < $minLoad) {
                $minLoad = $active;
                $selected = $agent;
            }
        }

        if (!$selected) {
            $conversation->update(['status' => 'pending']);
            return $conversation;
        }

        $conversation->update([
            'assigned_agent_id' => $selected->id,
            'status' => 'open',
        ]);

        return $conversation->fresh();
    }
}