<?php

namespace App\Listeners;

use App\Events\MessageReceived;

class BroadcastMessageToInbox
{
    public function handle(MessageReceived $event): void
    {
    }
}
