<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Model\DistributionList;

/**
 * A Verteiler with its members and every status and position there is.
 */
final readonly class ListDetails
{
    /**
     * @param list<ListedMember> $members    the current members on it, by last and first name
     * @param list<ListMember>   $candidates the current members who can be added by hand, by last and first name
     * @param list<ListStatus>   $statuses   in the configured order
     * @param list<ListPosition> $positions  in the configured order, the archived ones last
     */
    public function __construct(
        public DistributionList $list,
        public array $members,
        public array $candidates,
        public array $statuses,
        public array $positions,
    ) {}
}
