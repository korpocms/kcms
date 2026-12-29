<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * One option of a choice.
 */
final readonly class FieldOptionView
{
    public function __construct(
        public string $value,
        public string $label,
    ) {}
}
