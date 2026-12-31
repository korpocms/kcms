<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal;

use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Model\Semester;
use Kcms\Features\Affiliations\Domain\Model\Step;
use Kcms\Features\Affiliations\Domain\Ports\AffiliationStore;
use Kcms\Features\Affiliations\Domain\Ports\OfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\OfOrganizationFailure;
use Kcms\Features\Affiliations\Domain\Ports\RefersToFailure as StoreRefersToFailure;
use Kcms\Features\Affiliations\Domain\Ports\RemoveFailure as StoreRemoveFailure;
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
     * Adds an affiliation, or changes the member's one with the ID, which
     * keeps it.
     *
     * @param list<Step> $steps
     */
    #[\NoDiscard]
    public function save(?string $id, string $memberId, string $organizationId, ?Semester $endedIn, array $steps): ?SaveFailure
    {
        if (count($steps) > Affiliation::MAX_STEPS) {
            return SaveFailure::TooManySteps;
        }
        if (null !== $id) {
            $belongs = $this->belongsTo($memberId, $id);
            if (true !== $belongs) {
                return $belongs instanceof AffiliationsOfFailure ? SaveFailure::DatabaseFailed : SaveFailure::UnknownAffiliation;
            }
        }
        $id ??= Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveFailure::RandomnessFailed;
        }
        $affiliation = new Affiliation($id, $memberId, $organizationId, $steps, $endedIn);
        if ($affiliation->hasStepAfterEnd()) {
            return SaveFailure::StepAfterEnd;
        }

        return match ($this->store->replace($affiliation)) {
            null => null,
            ReplaceFailure::AlreadyAffiliated => SaveFailure::AlreadyAffiliated,
            ReplaceFailure::DatabaseFailed => SaveFailure::DatabaseFailed,
        };
    }

    /**
     * Deletes the member's affiliation with the ID.
     */
    #[\NoDiscard]
    public function remove(string $memberId, string $id): ?RemoveFailure
    {
        $belongs = $this->belongsTo($memberId, $id);
        if (true !== $belongs) {
            return $belongs instanceof AffiliationsOfFailure ? RemoveFailure::DatabaseFailed : RemoveFailure::UnknownAffiliation;
        }

        return $this->store->remove($id) instanceof StoreRemoveFailure ? RemoveFailure::DatabaseFailed : null;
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

    /**
     * Whether the affiliation is one of the member's. The caller's
     * permission was decided for this member, so without the check it would
     * reach the affiliations of every other one.
     */
    #[\NoDiscard]
    private function belongsTo(string $memberId, string $id): AffiliationsOfFailure|bool
    {
        $affiliations = $this->affiliationsOf($memberId);

        return $affiliations instanceof AffiliationsOfFailure
            ? $affiliations
            : array_any($affiliations, static fn (Affiliation $affiliation): bool => $affiliation->id === $id);
    }
}
