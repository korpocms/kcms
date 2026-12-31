<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

/**
 * What decides who is on a Verteiler (PRD 014), from the features that
 * own members and positions, which this feature does not know (ADR 001). App implements it
 * and lends the caller who may see the Verteiler what reading it needs.
 */
interface MemberFacts
{
    /**
     * @return list<ListMember>|MembersFailure the members who count as members today, by last and first name
     */
    #[\NoDiscard]
    public function members(): array|MembersFailure;

    /**
     * @return list<ListStatus>|StatusesFailure in the configured order
     */
    #[\NoDiscard]
    public function statuses(): array|StatusesFailure;

    /**
     * @return list<ListPosition>|PositionsFailure in the configured order, the archived ones last
     */
    #[\NoDiscard]
    public function positions(): array|PositionsFailure;
}
