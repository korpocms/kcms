<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A page of what a file search found, how many it found in all, and the
 * ID of the one folder its folder filter names, if it names exactly one.
 */
final readonly class FilePage
{
    /**
     * @param list<FileHit> $entries
     */
    public function __construct(
        public array $entries,
        public int $total,
        public ?string $folderId = null,
    ) {}
}
