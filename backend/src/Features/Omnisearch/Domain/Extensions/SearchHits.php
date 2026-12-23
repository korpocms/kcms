<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * The results a source found for one kind, and how many match in all.
 */
final readonly class SearchHits
{
    /**
     * @param list<SearchHit> $hits
     */
    public function __construct(
        public array $hits,
        public int $total,
    ) {}
}
