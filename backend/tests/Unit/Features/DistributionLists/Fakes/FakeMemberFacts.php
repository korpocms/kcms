<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Fakes;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\PositionsFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;

/**
 * Fixed members, statuses, and positions.
 */
final readonly class FakeMemberFacts implements MemberFacts
{
    /**
     * @param list<ListMember>|MembersFailure     $members
     * @param list<ListStatus>|StatusesFailure    $statuses
     * @param list<ListPosition>|PositionsFailure $positions
     */
    public function __construct(
        private array|MembersFailure $members = [],
        private array|StatusesFailure $statuses = [],
        private array|PositionsFailure $positions = [],
    ) {}

    public function members(): array|MembersFailure
    {
        return $this->members;
    }

    public function statuses(): array|StatusesFailure
    {
        return $this->statuses;
    }

    public function positions(): array|PositionsFailure
    {
        return $this->positions;
    }
}
