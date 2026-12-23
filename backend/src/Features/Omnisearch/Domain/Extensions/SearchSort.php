<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * A field sort, such as `name` or `semester`, by its canonical English
 * name (ADR 042). A source ignores a field it does not know and sorts by
 * relevance.
 */
final readonly class SearchSort
{
    public function __construct(
        public string $field,
        public bool $descending = false,
    ) {}
}
