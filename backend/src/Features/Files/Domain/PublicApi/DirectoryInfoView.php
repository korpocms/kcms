<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The grants of a directory and what it holds, for its side panel. The
 * counts cover what is directly in the directory and visible to the
 * principal, like its list.
 */
final readonly class DirectoryInfoView
{
    /**
     * @param list<GrantView> $grants        known groups by name, stale ones last; stale ones only if
     *                                       $canEditGrants
     * @param bool            $canEditGrants whether the principal may change the grants; for display only
     * @param int             $files         the files directly in the directory
     * @param int             $directories   the directories directly in it that the principal may see
     * @param int             $size          the total size in bytes of those files
     * @param string          $createdBy     the name of the account that created it
     * @param string          $updatedBy     the name of the account that changed it last
     */
    public function __construct(
        public array $grants,
        public bool $canEditGrants,
        public int $files,
        public int $directories,
        public int $size,
        public \DateTimeImmutable $createdAt,
        public string $createdBy,
        public \DateTimeImmutable $updatedAt,
        public string $updatedBy,
    ) {}
}
