<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Model;

/**
 * A circular ready to go out: written by the author, with replies to the
 * reply address, to every address in BCC.
 */
final readonly class Circular
{
    /**
     * @param list<string>     $addresses   distinct, each accepted by the postman
     * @param list<Attachment> $attachments
     */
    public function __construct(
        public string $authorName,
        public string $replyAddress,
        public array $addresses,
        public string $subject,
        public string $body,
        public array $attachments,
    ) {}
}
