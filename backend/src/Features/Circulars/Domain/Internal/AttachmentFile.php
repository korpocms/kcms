<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

/**
 * A file as the writer added it, before it is checked.
 */
final readonly class AttachmentFile
{
    /**
     * @param string $name the name the browser sent; any text
     */
    public function __construct(
        public string $name,
        public string $content,
    ) {}
}
