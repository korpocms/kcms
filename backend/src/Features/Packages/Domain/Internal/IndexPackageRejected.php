<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * A package entry of the signed index is not well-formed. The id and
 * version are set once the entry has passed their checks.
 */
final readonly class IndexPackageRejected implements VerifyIndexFailure
{
    public function __construct(
        public IndexPackageDefect $defect,
        public int $position,
        public ?string $id = null,
        public ?string $version = null,
    ) {}
}
