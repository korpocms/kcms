<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * An entry lies outside the role directories of the package type.
 */
final readonly class ArchiveEntryOutsideRoleDirectories implements ExtractPackageFailure
{
    /**
     * @param list<string> $roleDirectories the directories the type allows
     */
    public function __construct(
        public string $name,
        public array $roleDirectories,
    ) {}
}
