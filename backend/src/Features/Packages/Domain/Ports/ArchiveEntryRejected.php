<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * An entry of the archive is refused or could not be extracted.
 */
final readonly class ArchiveEntryRejected implements ExtractPackageFailure
{
    /**
     * @param string $name the name of the entry, empty while it is unknown
     */
    public function __construct(
        public ArchiveEntryDefect $defect,
        public int $index,
        public string $name,
    ) {}
}
