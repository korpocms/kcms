<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Model;

/**
 * A checked file of a circular.
 */
final readonly class Attachment
{
    /**
     * @param string $name      the sanitized file name the recipients see
     * @param string $mediaType as the content shows it
     */
    public function __construct(
        public string $name,
        public string $mediaType,
        public string $content,
    ) {}
}
