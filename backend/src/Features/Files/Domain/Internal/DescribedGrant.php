<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Features\Files\Domain\Model\Grant;

/**
 * A grant with its group as GroupDirectory describes it, or without one
 * if the group no longer exists: the grant is then stale (ADR 040).
 */
final readonly class DescribedGrant
{
    public function __construct(
        public Grant $grant,
        public ?DirectoryGroup $group,
    ) {}
}
