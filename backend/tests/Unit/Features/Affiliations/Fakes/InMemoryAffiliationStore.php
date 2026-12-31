<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Fakes;

use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Ports\AffiliationStore;
use Kcms\Features\Affiliations\Domain\Ports\OfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\OfOrganizationFailure;
use Kcms\Features\Affiliations\Domain\Ports\RefersToFailure;
use Kcms\Features\Affiliations\Domain\Ports\RemoveFailure;
use Kcms\Features\Affiliations\Domain\Ports\RemoveOfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\ReplaceFailure;

final class InMemoryAffiliationStore implements AffiliationStore
{
    /** @var array<string, Affiliation> by their ID */
    public array $affiliations = [];

    /** Whether the database cannot be used. */
    public bool $isUnavailable = false;

    public function ofMember(string $memberId): array|OfMemberFailure
    {
        return $this->isUnavailable
            ? OfMemberFailure::DatabaseFailed
            : array_values(array_filter($this->affiliations, static fn (Affiliation $affiliation): bool => $affiliation->memberId === $memberId));
    }

    public function ofOrganization(string $organizationId): array|OfOrganizationFailure
    {
        return $this->isUnavailable
            ? OfOrganizationFailure::DatabaseFailed
            : array_values(array_filter($this->affiliations, static fn (Affiliation $affiliation): bool => $affiliation->organizationId === $organizationId));
    }

    public function replace(Affiliation $affiliation): ?ReplaceFailure
    {
        if ($this->isUnavailable) {
            return ReplaceFailure::DatabaseFailed;
        }
        $isTaken = array_any($this->affiliations, static fn (Affiliation $other): bool => $other->id !== $affiliation->id
            && $other->memberId === $affiliation->memberId
            && $other->organizationId === $affiliation->organizationId);
        if ($isTaken) {
            return ReplaceFailure::AlreadyAffiliated;
        }
        $this->affiliations[$affiliation->id] = $affiliation;

        return null;
    }

    public function remove(string $id): ?RemoveFailure
    {
        if ($this->isUnavailable) {
            return RemoveFailure::DatabaseFailed;
        }
        unset($this->affiliations[$id]);

        return null;
    }

    public function removeOfMember(string $memberId): ?RemoveOfMemberFailure
    {
        if ($this->isUnavailable) {
            return RemoveOfMemberFailure::DatabaseFailed;
        }
        $this->affiliations = array_filter($this->affiliations, static fn (Affiliation $affiliation): bool => $affiliation->memberId !== $memberId);

        return null;
    }

    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        return $this->isUnavailable
            ? RefersToFailure::DatabaseFailed
            : array_any($this->affiliations, static fn (Affiliation $affiliation): bool => $affiliation->organizationId === $organizationId);
    }
}
