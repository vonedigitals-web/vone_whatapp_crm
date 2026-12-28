<?php

namespace App\Providers;

use App\Events\MessageReceived;
use App\Events\MessageSent;
use App\Listeners\BroadcastMessageToInbox;
use App\Listeners\CheckAITrigger;
use App\Listeners\TrackMessageAnalytics;
use App\Listeners\UpdateConversationLastMessage;
use App\Models\Message;
use App\Observers\MessageObserver;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->bind(\App\Services\Inbox\InboxService::class);
        $this->app->bind(\App\Services\Campaign\CampaignService::class);
        $this->app->bind(\App\Services\WhatsApp\WhatsAppAPIService::class);
        $this->app->bind(\App\Services\WhatsApp\WebhookProcessor::class);
        $this->app->bind(\App\Services\WhatsApp\MessageSender::class);
        $this->app->bind(\App\Services\Campaign\CampaignService::class);
    }

    public function boot(): void
    {
        $this->registerRateLimiter();
        $this->registerEventsAndObservers();
    }

    protected function registerEventsAndObservers(): void
    {
        Message::observe(MessageObserver::class);

        Event::listen(MessageReceived::class, [
            BroadcastMessageToInbox::class,
            UpdateConversationLastMessage::class,
            TrackMessageAnalytics::class,
            CheckAITrigger::class,
        ]);

        Event::listen(MessageSent::class, [
            TrackMessageAnalytics::class,
        ]);
    }

    protected function registerRateLimiter(): void
    {
        RateLimiter::for('whatsapp-api', function (Request $request) {
            $phoneNumberId = (int) $request->route('phoneNumberId');

            if ($phoneNumberId) {
                return Limit::perSecond(
                    config('whatsapp.rate_limits.messages_per_second', 80)
                )->by('whatsapp:' . $phoneNumberId);
            }

            return Limit::perSecond(
                config('whatsapp.rate_limits.messages_per_second', 80)
            )->by($request->user()?->id ?: $request->ip());
        });
    }
}
