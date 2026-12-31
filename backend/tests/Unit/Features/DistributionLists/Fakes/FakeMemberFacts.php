<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Fakes;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\PositionsFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;

/**
 * Fixed members, statuses, and positions. A member who is not among them
 * answers with the given failure.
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
        private MemberFailure $missingMember = MemberFailure::UnknownMember,
    ) {}

    public function members(): array|MembersFailure
    {
        return $this->members;
    }

    public function member(string $memberRef): ListMember|MemberFailure
    {
        return $this->members instanceof MembersFailure
            ? MemberFailure::Failed
            : array_find($this->members, static fn (ListMember $member): bool => $member->memberRef === $memberRef) ?? $this->missingMember;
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
