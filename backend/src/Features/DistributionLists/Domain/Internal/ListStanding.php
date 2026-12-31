<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\Standing;

/**
 * A Verteiler with how one member stands to it.
 */
final readonly class ListStanding
{
    public function __construct(
        public DistributionList $list,
        public Standing $standing,
    ) {}
}
