<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

/**
 * The statuses a search asks for by name, as the query language writes
 * them, such as Fux or Alter Herr; with none also members without a
 * status. Negated, members with none of them.
 */
final readonly class StatusSelection
{
    /**
     * @param list<string> $names
     */
    public function __construct(
        public array $names = [],
        public bool $none = false,
        public bool $negated = false,
    ) {}

    /**
     * Whether the selection asks for anything; an empty one does not
     * filter.
     */
    public function isEmpty(): bool
    {
        return [] === $this->names && !$this->none;
    }
}
