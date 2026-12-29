<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * A rendered mail as the transport sends it: plain text with the sender,
 * one recipient, and the global headers (ADR 031).
 */
final readonly class OutgoingMail
{
    /**
     * @param null|string      $senderName the display name, or null for none
     * @param list<MailHeader> $headers
     * @param null|Recipient   $replyTo    who gets the answers, or null for the sender's address
     */
    public function __construct(
        public string $senderAddress,
        public ?string $senderName,
        public Recipient $recipient,
        public string $subject,
        public string $body,
        public array $headers,
        public ?Recipient $replyTo = null,
    ) {}
}
