<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

/**
 * One filter of a search, such as `ordner:Vorstand` or
 * `-format:pdf,docx`: a node matches if it matches one of the values,
 * or, negated, none of them.
 */
final readonly class FilterTerm
{
    /**
     * @param list<string> $values
     */
    public function __construct(
        public array $values,
        public bool $negated = false,
    ) {}
}
