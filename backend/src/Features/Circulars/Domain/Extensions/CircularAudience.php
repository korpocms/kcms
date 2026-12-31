<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

/**
 * The members a circular can go to (PRD 010), from the features that own
 * members, accounts, and Verteiler. The implementation lends the caller who may send
 * circulars what reading them needs.
 */
interface CircularAudience
{
    /**
     * @return AudienceStatusesFailure|list<AudienceStatus> in the order of the statuses
     */
    #[\NoDiscard]
    public function statuses(): array|AudienceStatusesFailure;

    /**
     * @return AudienceMembersFailure|list<AudienceMember> the members who count as members today
     */
    #[\NoDiscard]
    public function members(): array|AudienceMembersFailure;

    /**
     * @return AudienceListsFailure|list<AudienceList> every Verteiler by name, also those hidden in profiles
     */
    #[\NoDiscard]
    public function lists(): array|AudienceListsFailure;

    /**
     * @return AudienceListMembersFailure|list<string> the IDs of the current members on the Verteiler
     */
    #[\NoDiscard]
    public function listMemberIds(string $listId): array|AudienceListMembersFailure;
}
