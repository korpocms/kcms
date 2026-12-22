<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * A message to many recipients as the transport sends it (ADR 031): plain
 * text with the sender, the Reply-To, distinct recipients that all go to
 * BCC, attachments, and the global headers.
 */
final readonly class OutgoingBulkMail
{
    /**
     * @param null|string          $senderName  the display name, or null for none
     * @param list<Recipient>      $recipients  distinct addresses
     * @param list<MailAttachment> $attachments
     * @param list<MailHeader>     $headers
     */
    public function __construct(
        public string $senderAddress,
        public ?string $senderName,
        public Recipient $replyTo,
        public array $recipients,
        public string $subject,
        public string $body,
        public array $attachments,
        public array $headers,
    ) {}
}
