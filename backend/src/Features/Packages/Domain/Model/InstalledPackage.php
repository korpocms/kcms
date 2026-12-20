<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A package installed on this instance and the source it is bound to (ADR 015).
 */
final readonly class InstalledPackage
{
    public function __construct(
        public string $id,
        public PackageType $type,
        public string $version,
        public string $sourceId,
    ) {}
}
