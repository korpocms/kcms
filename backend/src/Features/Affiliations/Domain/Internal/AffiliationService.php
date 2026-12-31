<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal;

use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Model\Step;
use Kcms\Features\Affiliations\Domain\Ports\AffiliationStore;
use Kcms\Features\Affiliations\Domain\Ports\OfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\OfOrganizationFailure;
use Kcms\Features\Affiliations\Domain\Ports\RefersToFailure as StoreRefersToFailure;
use Kcms\Features\Affiliations\Domain\Ports\RemoveOfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\ReplaceFailure;

/**
 * The affiliations of members. Whether the member and the organization
 * exist is checked by the caller, who knows their directories.
 */
final readonly class AffiliationService
{
    public function __construct(private AffiliationStore $store) {}

    /**
     * @return AffiliationsOfFailure|list<Affiliation>
     */
    #[\NoDiscard]
    public function affiliationsOf(string $memberId): AffiliationsOfFailure|array
    {
        $affiliations = $this->store->ofMember($memberId);

        return $affiliations instanceof OfMemberFailure ? AffiliationsOfFailure::DatabaseFailed : $affiliations;
    }

    /**
     * The affiliations of every member with the organization.
     *
     * @return AffiliationsInFailure|list<Affiliation>
     */
    #[\NoDiscard]
    public function affiliationsIn(string $organizationId): AffiliationsInFailure|array
    {
        $affiliations = $this->store->ofOrganization($organizationId);

        return $affiliations instanceof OfOrganizationFailure ? AffiliationsInFailure::DatabaseFailed : $affiliations;
    }

    /**
     * @param list<Step> $steps
     */
    #[\NoDiscard]
    public function add(string $memberId, string $organizationId, array $steps): ?AddFailure
    {
        if (count($steps) > Affiliation::MAX_STEPS) {
            return AddFailure::TooManySteps;
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return AddFailure::RandomnessFailed;
        }

        return match ($this->store->replace(new Affiliation($id, $memberId, $organizationId, $steps))) {
            null => null,
            ReplaceFailure::AlreadyAffiliated => AddFailure::AlreadyAffiliated,
            ReplaceFailure::DatabaseFailed => AddFailure::DatabaseFailed,
        };
    }

    /**
     * Deletes every affiliation of the member.
     */
    #[\NoDiscard]
    public function forget(string $memberId): ?ForgetFailure
    {
        return $this->store->removeOfMember($memberId) instanceof RemoveOfMemberFailure ? ForgetFailure::DatabaseFailed : null;
    }

    /**
     * Whether any affiliation, also one that ended, names the
     * organization.
     */
    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        $refers = $this->store->refersTo($organizationId);

        return $refers instanceof StoreRefersToFailure ? RefersToFailure::DatabaseFailed : $refers;
    }
}
