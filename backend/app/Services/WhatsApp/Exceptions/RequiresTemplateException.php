<?php

namespace App\Services\WhatsApp\Exceptions;

use RuntimeException;

class RequiresTemplateException extends RuntimeException
{
    protected string $conversationId;
    protected string $reason;

    public function __construct(
        string $conversationId = '',
        string $reason = 'Customer service window has expired. A template message is required.',
        ?\Throwable $previous = null
    ) {
        $this->conversationId = $conversationId;
        $this->reason = $reason;

        $message = "Cannot send free-form message to conversation [{$conversationId}]: {$reason}";

        parent::__construct($message, 0, $previous);
    }

    public function getConversationId(): string
    {
        return $this->conversationId;
    }

    public function getReason(): string
    {
        return $this->reason;
    }
}
