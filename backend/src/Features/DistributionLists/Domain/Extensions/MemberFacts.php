<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

/**
 * What decides who is on a Verteiler (PRD 014), from the feature that owns
 * members, which this feature does not know (ADR 001). App implements it
 * and lends the caller who may see the Verteiler what reading it needs.
 */
interface MemberFacts
{
    /**
     * @return list<ListMember>|MembersFailure the members who count as members today
     */
    #[\NoDiscard]
    public function members(): array|MembersFailure;

    /**
     * @return list<ListStatus>|StatusesFailure in the configured order
     */
    #[\NoDiscard]
    public function statuses(): array|StatusesFailure;
}
