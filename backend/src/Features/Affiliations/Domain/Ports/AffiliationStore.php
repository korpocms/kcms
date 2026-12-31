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
     * Writes the affiliation in place of the one with the same ID, if
     * there is one, all or nothing.
     */
    #[\NoDiscard]
    public function replace(Affiliation $affiliation): ?ReplaceFailure;
}
