<?php

namespace App\Services\WhatsApp\Exceptions;

use RuntimeException;

class WhatsAppAPIException extends RuntimeException
{
    protected int $metaErrorCode;
    protected string $metaErrorMessage;
    protected ?array $rawResponse;

    public function __construct(
        string $message = '',
        int $metaErrorCode = 0,
        string $metaErrorMessage = '',
        ?array $rawResponse = null,
        ?\Throwable $previous = null
    ) {
        $this->metaErrorCode = $metaErrorCode;
        $this->metaErrorMessage = $metaErrorMessage;
        $this->rawResponse = $rawResponse;

        $fullMessage = $message ?: "WhatsApp API error [{$metaErrorCode}]: {$metaErrorMessage}";

        parent::__construct($fullMessage, $metaErrorCode, $previous);
    }

    public function getMetaErrorCode(): int
    {
        return $this->metaErrorCode;
    }

    public function getMetaErrorMessage(): string
    {
        return $this->metaErrorMessage;
    }

    public function getRawResponse(): ?array
    {
        return $this->rawResponse;
    }

    public static function fromGraphResponse(array $response, ?int $statusCode = null): static
    {
        $error = $response['error'] ?? [];

        $code = $error['code'] ?? ($statusCode ?? 0);
        $message = $error['message'] ?? 'Unknown Graph API error';
        $errorSubcode = $error['error_subcode'] ?? null;

        $detail = $message;
        if ($errorSubcode) {
            $detail .= " (subcode: {$errorSubcode})";
        }

        return new static(
            message: $detail,
            metaErrorCode: (int) $code,
            metaErrorMessage: $message,
            rawResponse: $response,
        );
    }
}
