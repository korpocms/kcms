<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Features\Files\Domain\Model\NodePath;

/**
 * The grants of a directory and what it holds, as far as the principal
 * may see it.
 */
final readonly class DirectoryInfo
{
    /**
     * @param NodePath             $directory     the directory with its ancestors
     * @param list<DescribedGrant> $grants        known groups by name, stale ones last; stale ones only if
     *                                            $canEditGrants
     * @param bool                 $canEditGrants whether the principal may change the grants
     * @param int                  $files         the files directly in the directory
     * @param int                  $directories   the directories directly in it that the principal may read
     * @param int                  $size          the total size in bytes of those files
     */
    public function __construct(
        public NodePath $directory,
        public array $grants,
        public bool $canEditGrants,
        public int $files,
        public int $directories,
        public int $size,
    ) {}
}
