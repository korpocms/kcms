<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\Internal;

/**
 * A plain text mail to one recipient as PhpMailerTransport sends it.
 */
final readonly class SmtpMessage
{
    /**
     * @param list<array{string, string}> $headers        further headers as name and value
     * @param string                      $replyToAddress empty for no Reply-To header
     */
    public function __construct(
        public string $fromAddress,
        public string $fromName,
        public string $toAddress,
        public string $toName,
        public string $subject,
        public string $body,
        public array $headers,
        public string $replyToAddress,
        public string $replyToName,
    ) {}
}
