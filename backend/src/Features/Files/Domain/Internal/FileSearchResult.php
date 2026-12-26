<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

/**
 * A page of what a search of files found, how many it found in all, and
 * the one folder the criteria name, if they name exactly one.
 */
final readonly class FileSearchResult
{
    /**
     * @param list<FileSearchHit> $hits
     */
    public function __construct(
        public array $hits,
        public int $total,
        public ?string $folderId = null,
    ) {}
}
