<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * A plain text message to many recipients as PhpMailerTransport sends it:
 * every batch goes to its recipients in BCC, with the same sender,
 * Reply-To, text, attachments, and headers.
 */
final readonly class SmtpBulkMessage
{
    /**
     * @param list<list<array{string, string}>>   $batches     the recipients of each batch as address and name
     * @param list<array{string, string, string}> $attachments name, media type, and content
     * @param list<array{string, string}>         $headers     further headers as name and value
     */
    public function __construct(
        public string $fromAddress,
        public string $fromName,
        public string $replyToAddress,
        public string $replyToName,
        public array $batches,
        public string $subject,
        public string $body,
        public array $attachments,
        public array $headers,
    ) {}
}
