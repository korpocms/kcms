<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * A file attached to a mail (ADR 031): its name, media type, and
 * content. The sending feature checks size and type before.
 */
final readonly class MailAttachment
{
    /**
     * @param string $name      the file name the recipient sees, such as "Einladung.pdf"
     * @param string $mediaType such as "application/pdf"
     */
    public function __construct(
        public string $name,
        public string $mediaType,
        public string $content,
    ) {}
}
