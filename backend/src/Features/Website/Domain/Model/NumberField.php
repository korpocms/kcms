<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A whole number from the minimum to the maximum. It is never empty: a
 * new block starts with the default.
 */
final readonly class NumberField implements Field
{
    public bool $isRequired;

    public function __construct(
        public string $name,
        public string $label,
        public int $minimum,
        public int $maximum,
        public int $default,
    ) {
        $this->isRequired = true;
    }
}
