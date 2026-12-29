<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * One of a few options, such as a layout. The value is that of the
 * option; a new block starts with the first one.
 */
final readonly class ChoiceField implements Field
{
    public bool $isRequired;

    /**
     * @param non-empty-list<ChoiceOption> $options
     */
    public function __construct(
        public string $name,
        public string $label,
        public array $options,
    ) {
        $this->isRequired = true;
    }

    public function offers(string $value): bool
    {
        return array_any($this->options, static fn (ChoiceOption $option): bool => $option->value === $value);
    }
}
