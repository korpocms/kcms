<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * One filter of a search: a record matches when it matches any of the
 * values, or, if negated, none of them.
 */
final readonly class ValueFilter
{
    /**
     * @param list<string> $values
     */
    public function __construct(
        public array $values,
        public bool $negated = false,
    ) {}
}
