<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * One option of a choice field.
 */
final readonly class ChoiceOption
{
    /**
     * @param string $value what is stored
     * @param string $label what the editor shows
     */
    public function __construct(
        public string $value,
        public string $label,
    ) {}
}
