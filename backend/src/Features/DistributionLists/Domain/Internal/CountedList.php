<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Model\DistributionList;

/**
 * A Verteiler with how many current members are on it.
 */
final readonly class CountedList
{
    public function __construct(
        public DistributionList $list,
        public int $memberCount,
    ) {}
}
