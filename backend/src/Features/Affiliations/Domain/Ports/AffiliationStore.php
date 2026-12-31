<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Ports;

use Kcms\Features\Affiliations\Domain\Model\Affiliation;

interface AffiliationStore
{
    /**
     * @return list<Affiliation>|OfMemberFailure in no particular order
     */
    #[\NoDiscard]
    public function ofMember(string $memberId): array|OfMemberFailure;

    /**
     * Those of every member who belongs, or belonged, to the organization.
     *
     * @return list<Affiliation>|OfOrganizationFailure in no particular order
     */
    #[\NoDiscard]
    public function ofOrganization(string $organizationId): array|OfOrganizationFailure;

    /**
     * Writes the affiliation with its steps in place of the one with the same ID, if
     * there is one, all or nothing.
     */
    #[\NoDiscard]
    public function replace(Affiliation $affiliation): ?ReplaceFailure;

    /**
     * Deletes the affiliation with its steps, if there is one.
     */
    #[\NoDiscard]
    public function remove(string $id): ?RemoveFailure;

    /**
     * Deletes every affiliation of the member with its steps.
     */
    #[\NoDiscard]
    public function removeOfMember(string $memberId): ?RemoveOfMemberFailure;

    /**
     * Whether any affiliation names the organization.
     */
    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure;
}
