<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * Text of several paragraphs with the formatting of MarkdownRenderer.
 */
final readonly class RichTextField implements Field
{
    /**
     * @param int $maxLength in characters
     */
    public function __construct(
        public string $name,
        public string $label,
        public bool $isRequired = false,
        public int $maxLength = 20000,
    ) {}
}
