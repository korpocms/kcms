<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * A newer version of an installed package that its bound source offers.
 */
final readonly class UpdateCandidate
{
    public function __construct(
        public InstalledPackage $installed,
        public IndexEntry $entry,
    ) {}
}
