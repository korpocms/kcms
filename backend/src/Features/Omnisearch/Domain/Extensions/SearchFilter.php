<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * A filter of the criteria by its canonical English name, such as
 * `member` or `format`: a result matches one of the values, or, if
 * negated, none of them.
 */
final readonly class SearchFilter
{
    /**
     * @param list<string> $values
     */
    public function __construct(
        public string $name,
        public array $values,
        public bool $negated = false,
    ) {}
}
