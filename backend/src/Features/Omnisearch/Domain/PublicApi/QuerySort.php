<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * A field sort by its canonical English name (ADR 042); a kind that does
 * not know the field sorts by relevance.
 */
final readonly class QuerySort
{
    public function __construct(
        public string $field,
        public bool $descending = false,
    ) {}
}
