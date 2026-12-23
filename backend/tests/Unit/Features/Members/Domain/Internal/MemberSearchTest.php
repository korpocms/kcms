<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Members\Domain\Internal\FoundMember;
use Kcms\Features\Members\Domain\Internal\FoundMembers;
use Kcms\Features\Members\Domain\Internal\MemberSearch;
use Kcms\Features\Members\Domain\Internal\StatusSelection;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberOrder;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Ports\MemberFilter;
use Kcms\Features\Members\Domain\Ports\MemberStatusCondition;
use Kcms\Features\Members\Domain\Ports\MemberStore;
use PHPUnit\Framework\TestCase;

/**
 * How member search resolves statuses, ranks, guesses, and pages in PHP
 * (PRD 011, ADR 044), against a stub of the store that answers like the
 * database would for the rows given.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberSearchTest extends TestCase
{
    /** @var list<array{MemberFilter, MemberOrder, int, int}> */
    private array $searched = [];

    /** @var list<MemberFilter> */
    private array $counted = [];

    public function testStatusNamesAreComparedLikeSearchText(): void
    {
        $this->search([], [], new StatusSelection(['alter  herr', 'FUX']));

        self::assertEquals(new MemberStatusCondition(['s-ah', 's-fux'], false, false), $this->counted[0]->status);
    }

    public function testKeinerMeansWithoutStatusAndUnknownNamesFindNoOne(): void
    {
        $this->search([], [], new StatusSelection(['keiner'], negated: true));
        $this->search([], [], new StatusSelection(['Kaiser']));

        self::assertEquals(new MemberStatusCondition([], true, true), $this->counted[0]->status);
        self::assertEquals(new MemberStatusCondition([], false, false), $this->counted[1]->status, 'No status is named Kaiser, so the condition matches no one.');
    }

    public function testAnEmptySelectionDoesNotFilter(): void
    {
        $this->search([], []);

        self::assertNull($this->counted[0]->status);
    }

    public function testRelevanceRanksExactBeforeWordStartsBeforeContained(): void
    {
        $exact = $this->search([self::member('m-3', 'Max', 'Weber')], ['Max', 'Weber'], order: MemberOrder::Relevance);

        self::assertSame(MatchKind::Exact, $exact->members[0]->score->kind);
        self::assertSame([[0, 9]], $exact->members[0]->highlights);

        $rows = [self::member('m-1', 'Anna', 'Sweber'), self::member('m-2', 'Weber', 'Zander'), self::member('m-3', 'Max', 'Weber')];
        $found = $this->search($rows, ['weber'], order: MemberOrder::Relevance);

        self::assertSame(['m-3', 'm-2', 'm-1'], self::ids($found), 'Word starts before contained, then by last name.');
        self::assertSame([MatchKind::AllWordStarts, MatchKind::AllWordStarts, MatchKind::AllContained], array_map(static fn (FoundMember $member): MatchKind => $member->score->kind, $found->members));
        self::assertSame([[0, 5]], $found->members[1]->highlights, 'The first name Weber of Weber Zander.');
        self::assertSame(3, $found->total);
    }

    public function testRelevancePagesInPhp(): void
    {
        $rows = [self::member('m-1', 'Anna', 'Weber'), self::member('m-2', 'Ben', 'Weber'), self::member('m-3', 'Cara', 'Weber'), self::member('m-4', 'Dora', 'Weber')];

        $found = $this->search($rows, ['Weber'], order: MemberOrder::Relevance, offset: 1, limit: 2);

        self::assertSame(['m-2', 'm-3'], self::ids($found));
        self::assertSame(4, $found->total);
        self::assertSame([0, MemberSearch::MAX_ROWS], [$this->searched[0][2], $this->searched[0][3]]);
    }

    public function testFieldSortsPageInTheStore(): void
    {
        $rows = [self::member('m-1', 'Anna', 'Weber'), self::member('m-2', 'Ben', 'Weber'), self::member('m-3', 'Cara', 'Weber')];

        $this->search($rows, ['Weber'], order: MemberOrder::NameDescending, offset: 20, limit: 10);

        self::assertSame([MemberOrder::NameDescending, 20, 10], [$this->searched[0][1], $this->searched[0][2], $this->searched[0][3]]);
    }

    public function testFewMatchesAddGuessesBySpellingAndSound(): void
    {
        $names = [self::member('m-1', 'Domenik', 'Weber'), self::member('m-2', 'Fritz', 'Meyer'), self::member('m-3', 'Paul', 'Schulz')];

        $typo = $this->search([], ['Wber'], names: $names);
        $sound = $this->search([], ['Maier'], names: $names);

        self::assertSame(['m-1'], self::ids($typo));
        self::assertSame(1, $typo->total);
        self::assertSame(MatchKind::Guess, $typo->members[0]->score->kind);
        self::assertSame([[8, 13]], $typo->members[0]->highlights);
        self::assertSame(['m-2'], self::ids($sound), 'Maier and Meyer sound alike.');
    }

    public function testGuessesFollowTheExactMatches(): void
    {
        $names = [self::member('m-1', 'Anna', 'Weber'), self::member('m-2', 'Ben', 'Schulz'), self::member('m-3', 'Cara', 'Wiber')];

        $found = $this->search([self::member('m-1', 'Anna', 'Weber')], ['Weber'], names: $names, order: MemberOrder::Relevance);

        self::assertSame(['m-1', 'm-3'], self::ids($found), 'Anna Weber is not guessed again.');
        self::assertSame(2, $found->total);
    }

    public function testPhrasesAreNeverGuessed(): void
    {
        $found = $this->search([], [], phrases: ['Domnik Weber'], names: [self::member('m-1', 'Domenik', 'Weber')]);

        self::assertSame([], $found->members);
        self::assertSame(0, $found->total);
    }

    public function testPunctuationAloneIsNoWord(): void
    {
        $this->search([], ['-', 'Weber']);

        self::assertSame(['Weber'], $this->counted[0]->words);
    }

    public function testTheNicknameIsHighlightedApart(): void
    {
        $rows = [self::member('m-1', 'Domenik', 'Weber', 'Tröte'), self::member('m-2', 'Anna', 'Trotzki')];

        $found = $this->search($rows, ['trot'], order: MemberOrder::Relevance);

        self::assertSame(['m-2', 'm-1'], self::ids($found), 'Both start a word, so by last name.');
        self::assertSame([[5, 9]], $found->members[0]->highlights);
        self::assertSame([], $found->members[0]->nicknameHighlights, 'Anna has no nickname.');
        self::assertSame([], $found->members[1]->highlights);
        self::assertSame([[0, 4]], $found->members[1]->nicknameHighlights, 'The umlaut is folded and highlighted in the original.');
    }

    public function testAGuessedNicknameIsHighlighted(): void
    {
        $names = [self::member('m-1', 'Domenik', 'Weber', 'Kampfhahn')];

        $found = $this->search([], ['Kampfhan'], names: $names);

        self::assertSame(MatchKind::Guess, $found->members[0]->score->kind);
        self::assertSame([], $found->members[0]->highlights);
        self::assertSame([[0, 9]], $found->members[0]->nicknameHighlights);
    }

    public function testStatusSortPutsMembersWithoutStatusLast(): void
    {
        $rows = [self::member('m-1', 'Anna', 'Weber'), self::member('m-2', 'Ben', 'Weber'), self::member('m-3', 'Cara', 'Weber')];
        $statuses = ['m-1' => null, 'm-2' => 's-fux', 'm-3' => 's-ah'];

        // Guessed, so ranked here.
        $ascending = $this->search([], ['Wber'], names: $rows, order: MemberOrder::Status, statusOf: $statuses);
        $descending = $this->search([], ['Wber'], names: $rows, order: MemberOrder::StatusDescending, statusOf: $statuses);

        self::assertSame(['m-3', 'm-2', 'm-1'], self::ids($ascending), 'Alter Herr is configured before Fux.');
        self::assertSame(['m-2', 'm-3', 'm-1'], self::ids($descending));
    }

    /**
     * @param list<Member>               $rows     what the database finds
     * @param list<string>               $words
     * @param list<string>               $phrases
     * @param list<Member>               $names    what the guess pass reads
     * @param array<string, null|string> $statusOf the status of each member by ID, s-fux without one
     */
    private function search(
        array $rows,
        array $words,
        StatusSelection $statuses = new StatusSelection(),
        array $phrases = [],
        array $names = [],
        MemberOrder $order = MemberOrder::Name,
        int $offset = 0,
        int $limit = 50,
        array $statusOf = [],
    ): FoundMembers {
        $withStatus = static fn (Member $member): array => [$member, array_key_exists($member->id, $statusOf) ? $statusOf[$member->id] : 's-fux'];
        $store = self::createStub(MemberStore::class);
        $store->method('statuses')->willReturn([new MemberStatus('s-ah', 'Alter Herr', 1), new MemberStatus('s-fux', 'Fux', 2)]);
        $store->method('countMembers')->willReturnCallback(function (MemberFilter $filter) use ($rows): int {
            $this->counted[] = $filter;

            return count($rows);
        });
        $store->method('searchMembers')->willReturnCallback(function (MemberFilter $filter, MemberOrder $order, int $offset, int $limit) use ($rows, $withStatus): array {
            $this->searched[] = [$filter, $order, $offset, $limit];

            return array_map($withStatus, $rows);
        });
        $store->method('memberNames')->willReturn(array_map($withStatus, $names));
        $clock = new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22 12:00:00');
            }
        };

        $found = new MemberSearch($store, $clock)->search($words, $phrases, [], $statuses, $order, $offset, $limit, true);
        self::assertInstanceOf(FoundMembers::class, $found);

        return $found;
    }

    private static function member(string $id, string $firstName, string $lastName, ?string $nickname = null): Member
    {
        return new Member($id, $firstName, $lastName, nickname: $nickname);
    }

    /**
     * @return list<string>
     */
    private static function ids(FoundMembers $found): array
    {
        return array_map(static fn (FoundMember $member): string => $member->member->id, $found->members);
    }
}
