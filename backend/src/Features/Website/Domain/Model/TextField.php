<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * One line of plain text.
 */
final readonly class TextField implements Field
{
    /**
     * @param int $maxLength in characters
     */
    public function __construct(
        public string $name,
        public string $label,
        public bool $isRequired = false,
        public int $maxLength = 200,
    ) {}
}
