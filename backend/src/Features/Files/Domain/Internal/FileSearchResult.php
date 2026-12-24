<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

/**
 * A page of what a search of files found, and how many it found in all.
 */
final readonly class FileSearchResult
{
    /**
     * @param list<FileSearchHit> $hits
     */
    public function __construct(
        public array $hits,
        public int $total,
    ) {}
}
