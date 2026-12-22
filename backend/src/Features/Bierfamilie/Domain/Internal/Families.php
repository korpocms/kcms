<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Internal;

use Kcms\Features\Bierfamilie\Domain\Model\Family;
use Kcms\Features\Bierfamilie\Domain\Model\LeibburschLink;
use Kcms\Features\Bierfamilie\Domain\Ports\DeleteLinkFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\DeleteMemberLinksFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\LeibburschStore;
use Kcms\Features\Bierfamilie\Domain\Ports\LinksBetweenFailure as StoreLinksBetweenFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\LinksOfFailure;
use Kcms\Features\Bierfamilie\Domain\Ports\SaveLinkFailure;

/**
 * The Bierfamilie of members. Only a member's link to the Leibbursch is
 * stored; the Leibfüchse of a member are those linked to the member.
 */
final readonly class Families
{
    /** How many Leibburschen up the chain a new link is checked for a cycle. */
    private const int MAX_GENERATIONS = 100;

    public function __construct(private LeibburschStore $store) {}

    #[\NoDiscard]
    public function familyOf(string $memberRef): Family|FamilyOfFailure
    {
        $links = $this->store->linksOf($memberRef);
        if ($links instanceof LinksOfFailure) {
            return FamilyOfFailure::DatabaseFailed;
        }
        $leibbursch = null;
        $leibfuechse = [];
        foreach ($links as $link) {
            if ($link->memberRef === $memberRef) {
                $leibbursch = $link;
            } else {
                $leibfuechse[] = $link;
            }
        }

        return new Family($leibbursch, $leibfuechse);
    }

    /**
     * The links that began from from to before to, each YYYY-MM-DD,
     * oldest first.
     *
     * @return LinksBetweenFailure|list<LeibburschLink>
     */
    #[\NoDiscard]
    public function linksBetween(string $from, string $to): array|LinksBetweenFailure
    {
        $links = $this->store->linksBetween($from, $to);

        return $links instanceof StoreLinksBetweenFailure ? LinksBetweenFailure::DatabaseFailed : $links;
    }

    /**
     * Links the member to the Leibbursch since the day, or removes the
     * link when leibburschRef is null. The Leibbursch may not be the
     * member's Leibfux, nor one further down, so the links form no cycle.
     *
     * @param list<string> $memberRefs the members that can be a Leibbursch
     */
    #[\NoDiscard]
    public function link(string $memberRef, ?string $leibburschRef, ?string $since, array $memberRefs): ?LinkFailure
    {
        if (null === $leibburschRef) {
            return $this->store->delete($memberRef) instanceof DeleteLinkFailure ? LinkFailure::DatabaseFailed : null;
        }
        if (null === $since) {
            return LinkFailure::MissingSince;
        }
        if ($leibburschRef === $memberRef) {
            return LinkFailure::SelfAsLeibbursch;
        }
        if (!in_array($leibburschRef, $memberRefs, true)) {
            return LinkFailure::UnknownMember;
        }
        // ponytail: one query per generation, bounded; a longer chain goes unchecked.
        $ref = $leibburschRef;
        for ($generation = 0; $generation < self::MAX_GENERATIONS && null !== $ref; ++$generation) {
            $family = $this->familyOf($ref);
            if ($family instanceof FamilyOfFailure) {
                return LinkFailure::DatabaseFailed;
            }
            $ref = $family->leibbursch?->leibburschRef;
            if ($ref === $memberRef) {
                return LinkFailure::LeibfuxAsLeibbursch;
            }
        }

        return $this->store->save(new LeibburschLink($memberRef, $leibburschRef, $since)) instanceof SaveLinkFailure ? LinkFailure::DatabaseFailed : null;
    }

    /**
     * Removes the member from every Bierfamilie: the own link to the
     * Leibbursch, and the links of the Leibfüchse, who then have none.
     */
    #[\NoDiscard]
    public function forget(string $memberRef): ?ForgetFailure
    {
        return $this->store->deleteMember($memberRef) instanceof DeleteMemberLinksFailure ? ForgetFailure::DatabaseFailed : null;
    }
}
