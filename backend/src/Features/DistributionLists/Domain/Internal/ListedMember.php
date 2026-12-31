<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Model\Standing;

/**
 * A current member on a Verteiler with what puts them on it.
 */
final readonly class ListedMember
{
    public function __construct(
        public ListMember $member,
        public Standing $standing,
    ) {}
}
