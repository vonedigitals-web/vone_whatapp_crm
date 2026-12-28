<?php

namespace App\Services\Inbox;

use App\Models\Conversation;
use App\Models\Contact;
use App\Models\User;
use Illuminate\Support\Facades\Cache;

/**
 * Tracks the 24-hour WhatsApp customer service window per conversation,
 * plus per-agent presence and typing state.
 * Uses Laravel Cache so it runs seamlessly on file, database, or redis drivers.
 */
class WindowManager
{
    protected const WINDOW_HOURS = 24;

    /**
     * Refresh the service window when any inbound message arrives.
     */
    public function refresh(Conversation $conversation): void
    {
        $expiresAt = now()->addHours(self::WINDOW_HOURS);

        $conversation->update([
            'customer_service_window' => $expiresAt,
        ]);

        try {
            Cache::put(
                $this->windowKey($conversation->id),
                $expiresAt->toIso8601String(),
                now()->addHours(self::WINDOW_HOURS)
            );
        } catch (\Throwable) {}
    }

    /**
     * Check whether a conversation is within the window.
     */
    public function isInWindow(Conversation $conversation): bool
    {
        try {
            $cached = Cache::get($this->windowKey($conversation->id));
            if ($cached) {
                return now()->lessThan(\Carbon\Carbon::parse($cached));
            }
        } catch (\Throwable) {}

        $window = $conversation->customer_service_window;
        if ($window) {
            try {
                Cache::put($this->windowKey($conversation->id), $window->toIso8601String(), now()->addHours(self::WINDOW_HOURS));
            } catch (\Throwable) {}
            return now()->lessThan($window);
        }

        if ($conversation->last_message_at) {
            return now()->lessThan($conversation->last_message_at->copy()->addHours(self::WINDOW_HOURS));
        }

        return false;
    }

    /**
     * Set an agent's online presence.
     */
    public function setOnline(int $userId, bool $online): void
    {
        User::where('id', $userId)->update(['is_online' => $online]);

        try {
            Cache::put(
                'agent:presence:' . $userId,
                $online ? '1' : '0',
                now()->addSeconds($online ? 3600 : 60)
            );
        } catch (\Throwable) {}
    }

    /**
     * Mark typing state.
     */
    public function setTyping(int $conversationId, int $userId, bool $typing): void
    {
        $key = 'typing:' . $conversationId;
        try {
            $current = Cache::get($key, []);
            if (!is_array($current)) $current = [];

            if ($typing) {
                if (!in_array($userId, $current)) {
                    $current[] = $userId;
                }
                Cache::put($key, $current, now()->addSeconds(5));
            } else {
                $current = array_values(array_filter($current, fn($id) => $id !== $userId));
                Cache::put($key, $current, now()->addSeconds(5));
            }
        } catch (\Throwable) {}
    }

    public function getTypingUsers(int $conversationId): array
    {
        try {
            $current = Cache::get('typing:' . $conversationId, []);
            return is_array($current) ? $current : [];
        } catch (\Throwable) {
            return [];
        }
    }

    protected function windowKey(int $conversationId): string
    {
        return 'window:conv:' . $conversationId;
    }
}