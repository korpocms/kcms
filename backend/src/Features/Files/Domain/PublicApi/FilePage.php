<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A page of what a file search found, and how many it found in all.
 */
final readonly class FilePage
{
    /**
     * @param list<FileHit> $entries
     */
    public function __construct(
        public array $entries,
        public int $total,
    ) {}
}
