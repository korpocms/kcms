<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The archive is larger than allowed, so it cannot fill the disk.
 */
final readonly class ArchiveLimitExceeded implements ExtractPackageFailure
{
    /**
     * @param int $max the number of entries or bytes allowed
     */
    public function __construct(
        public ArchiveLimit $limit,
        public int $max,
    ) {}
}
