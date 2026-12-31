<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Fakes;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;

/**
 * Fixed members and statuses.
 */
final readonly class FakeMemberFacts implements MemberFacts
{
    /**
     * @param list<ListMember>|MembersFailure  $members
     * @param list<ListStatus>|StatusesFailure $statuses
     */
    public function __construct(
        private array|MembersFailure $members = [],
        private array|StatusesFailure $statuses = [],
    ) {}

    public function members(): array|MembersFailure
    {
        return $this->members;
    }

    public function statuses(): array|StatusesFailure
    {
        return $this->statuses;
    }
}
