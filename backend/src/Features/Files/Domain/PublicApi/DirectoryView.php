<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The directory a list shows.
 */
final readonly class DirectoryView
{
    /**
     * @param list<CrumbView> $path     the directories above it, from the root down; empty for a root
     * @param bool            $canWrite whether the principal may create and upload in it; for display only,
     *                                  every change checks again
     */
    public function __construct(
        public string $id,
        public string $name,
        public array $path,
        public bool $canWrite,
    ) {}
}
