<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Core\TextMatching\PublicApi\WordMatch;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberOrder;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Ports\CountMembersFailure;
use Kcms\Features\Members\Domain\Ports\MemberFilter;
use Kcms\Features\Members\Domain\Ports\MemberNamesFailure;
use Kcms\Features\Members\Domain\Ports\MemberStatusCondition;
use Kcms\Features\Members\Domain\Ports\MemberStore;
use Kcms\Features\Members\Domain\Ports\SearchMembersFailure as StoreSearchMembersFailure;
use Kcms\Features\Members\Domain\Ports\StatusesFailure as StoreStatusesFailure;

/**
 * Finds members by their names and nickname (PRD 011, ADR 044).
 *
 * The database filters with `LIKE`; how well a member matches, and what
 * to highlight, is computed here. When fewer than three members match
 * and the query has words but no phrase, guesses by edit distance and
 * Kölner Phonetik are added from the names of every member the caller
 * may see.
 *
 * Sorted by name or status, the database pages; sorted by relevance, or
 * with guesses, the first MAX_ROWS members are ranked and paged here.
 */
final readonly class MemberSearch
{
    /** The most members ranked in PHP; pages beyond them are empty. */
    public const int MAX_ROWS = 200;

    /** Fewer exact matches than this add guesses. */
    private const int GUESS_BELOW = 3;

    /** The status names that mean "without a status" unless a status has that name. */
    private const array NO_STATUS = ['keiner', 'none'];

    public function __construct(
        private MemberStore $store,
        private Clock $clock,
    ) {}

    /**
     * @param list<string> $words    each must occur in the full name or nickname
     * @param list<string> $phrases  each must occur as a whole; never guessed
     * @param list<string> $excluded words and phrases that must not occur
     */
    #[\NoDiscard]
    public function search(
        array $words,
        array $phrases,
        array $excluded,
        StatusSelection $statuses,
        MemberOrder $order,
        int $offset,
        int $limit,
        bool $includesFormer,
    ): FoundMembers|SearchMembersFailure {
        $words = self::meaningful($words);
        $phrases = self::meaningful($phrases);
        $known = $this->store->statuses();
        if ($known instanceof StoreStatusesFailure) {
            return SearchMembersFailure::DatabaseFailed;
        }
        $terms = [...$words, ...$phrases];
        $filter = new MemberFilter(
            $terms,
            self::meaningful($excluded),
            $statuses->isEmpty() ? null : self::condition($statuses, $known),
            $this->clock->now()->format('Y-m-d'),
            $includesFormer,
        );

        $total = $this->store->countMembers($filter);
        if ($total instanceof CountMembersFailure) {
            return SearchMembersFailure::DatabaseFailed;
        }
        $guessing = $total < self::GUESS_BELOW && [] !== $words && [] === $phrases;
        $ranksHere = $guessing || MemberOrder::Relevance === $order;
        $rows = $ranksHere
            ? $this->store->searchMembers($filter, $order, 0, self::MAX_ROWS)
            : $this->store->searchMembers($filter, $order, max(0, $offset), max(0, $limit));
        if ($rows instanceof StoreSearchMembersFailure) {
            return SearchMembersFailure::DatabaseFailed;
        }

        $found = [];
        $seen = [];
        foreach ($rows as [$member, $statusId]) {
            $found[] = self::matched($member, $statusId, $terms);
            $seen[$member->id] = true;
        }
        if ($guessing) {
            $candidates = $this->store->memberNames($filter);
            if ($candidates instanceof MemberNamesFailure) {
                return SearchMembersFailure::DatabaseFailed;
            }
            foreach ($candidates as [$member, $statusId]) {
                $guess = isset($seen[$member->id]) ? null : WordMatch::guess(self::texts($member), $words, true);
                if (null !== $guess) {
                    $found[] = new FoundMember($member, $statusId, $guess->score(), $guess->highlights, $guess->fieldHighlights[1] ?? []);
                    ++$total;
                }
            }
        }
        if ($ranksHere) {
            $ranks = [];
            foreach ($known as $rank => $status) {
                $ranks[$status->id] = $rank;
            }
            usort($found, static fn (FoundMember $a, FoundMember $b): int => self::compare($a, $b, $order, $ranks));
            $found = array_slice($found, max(0, $offset), max(0, $limit));
        }

        return new FoundMembers($found, $total);
    }

    /**
     * The status IDs the names mean, compared like search text. A name no
     * status has means "without a status" if it is keiner or none, and
     * nothing otherwise, so an unknown status finds no one.
     *
     * @param list<MemberStatus> $known
     */
    private static function condition(StatusSelection $selection, array $known): MemberStatusCondition
    {
        $ids = [];
        $none = $selection->none;
        foreach ($selection->names as $name) {
            $wanted = TextNormalizer::normalize($name);
            $matching = array_filter($known, static fn (MemberStatus $status): bool => TextNormalizer::normalize($status->displayName) === $wanted);
            if ([] === $matching) {
                $none = $none || in_array($wanted, self::NO_STATUS, true);

                continue;
            }
            foreach ($matching as $status) {
                $ids[$status->id] = true;
            }
        }

        return new MemberStatusCondition(array_keys($ids), $none, $selection->negated);
    }

    /**
     * @param list<string> $terms
     */
    private static function matched(Member $member, ?string $statusId, array $terms): FoundMember
    {
        if ([] === $terms) {
            // Only filters: every member found matches them alike.
            return new FoundMember($member, $statusId, new Score(MatchKind::AllWordStarts), [], []);
        }
        $match = WordMatch::of(self::texts($member), $terms);
        if (null === $match) {
            // The database matched where the normalized texts do not, such
            // as across the space between first and last name.
            return new FoundMember($member, $statusId, new Score(MatchKind::AllContained), [], []);
        }

        return new FoundMember($member, $statusId, $match->score(), $match->highlights, $match->fieldHighlights[1] ?? []);
    }

    /**
     * The texts words match, the shown full name first.
     *
     * @return list<string>
     */
    private static function texts(Member $member): array
    {
        return [$member->firstName.' '.$member->lastName, $member->nickname ?? ''];
    }

    /**
     * The texts with anything to match: a text of only punctuation would
     * find nothing in the database and everything in PHP.
     *
     * @param list<string> $texts
     *
     * @return list<string>
     */
    private static function meaningful(array $texts): array
    {
        return array_values(array_filter($texts, static fn (string $text): bool => '' !== TextNormalizer::normalize($text)));
    }

    /**
     * @param array<string, int> $ranks the place of each status in the configured order
     */
    private static function compare(FoundMember $a, FoundMember $b, MemberOrder $order, array $ranks): int
    {
        $byName = self::nameKey($a->member) <=> self::nameKey($b->member);

        return match ($order) {
            MemberOrder::Relevance => $a->score->compare($b->score) ?: $byName,
            MemberOrder::Name => $byName,
            MemberOrder::NameDescending => -$byName,
            MemberOrder::Status => self::rank($a, $ranks, false) <=> self::rank($b, $ranks, false) ?: $byName,
            MemberOrder::StatusDescending => self::rank($a, $ranks, true) <=> self::rank($b, $ranks, true) ?: $byName,
        };
    }

    /**
     * @return list<string> last name, first name, ID, compared like search text
     */
    private static function nameKey(Member $member): array
    {
        return [TextNormalizer::normalize($member->lastName), TextNormalizer::normalize($member->firstName), $member->id];
    }

    /**
     * @param array<string, int> $ranks
     */
    private static function rank(FoundMember $found, array $ranks, bool $descending): int
    {
        $rank = null === $found->statusId ? null : ($ranks[$found->statusId] ?? null);
        if (null === $rank) {
            // Members without a status come last in either direction.
            return PHP_INT_MAX;
        }

        return $descending ? -$rank : $rank;
    }
}
