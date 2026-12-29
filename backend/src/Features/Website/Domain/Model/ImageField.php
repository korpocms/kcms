<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * An uploaded image with its alternative text, or marked as decorative.
 * The value is {id, alt, isDecorative}; an ID of null means no image.
 */
final readonly class ImageField implements Field
{
    public function __construct(
        public string $name,
        public string $label,
        public bool $isRequired = false,
    ) {}
}
