<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Semesters;

use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentHit;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentPage;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentQuery;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentSort;
use Kcms\Features\Semesters\Domain\PublicApi\DateRange;
use Kcms\Features\Semesters\Domain\PublicApi\NameFilter;
use Kcms\Features\Semesters\Domain\PublicApi\PositionKind;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SortDirection;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The search of Chargen und Ämter of PRD 011 against the database, with
 * the examples of docs/research/omni-search-queries.md. The semesters lie
 * in the years 2311 and 2312, so every query limits the start to them.
 * Who held what:
 *
 * | Semester   | Senior (x)            | Consenior (xx)        | Kassenwart (Amt) |
 * |------------|-----------------------|-----------------------|------------------|
 * | WS 2311/12 | Weber, discharged     | Schmidt, not dischgd. | Weber            |
 * | SS 2312    | Schmidt               | Weber, discharged     | Maierhuber       |
 * | WS 2312/13 | Maierhuber            |                       | Weber            |
 *
 * The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class AssignmentSearchTest extends DatabaseTestCase
{
    /** Every query starts here, so assignments of other tests stay out. */
    private const string FIRST_DAY = '2311-01-01';

    private string $weber = '';

    private string $schmidt = '';

    private string $maierhuber = '';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeRows();
        $this->weber = $this->member('Domenik', 'Weber');
        $this->schmidt = $this->member('Karl', 'Schmidt');
        $this->maierhuber = $this->member('Anna', 'Maierhuber');
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('as-test-ws11', 'WS 2311/12', '2311-10-01'), ('as-test-ss12', 'SS 2312', '2312-04-01'), ('as-test-ws12', 'WS 2312/13', '2312-10-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES
            ('as-test-senior', 'Senior', 0, 'x', 1), ('as-test-consenior', 'Consenior', 1, 'xx', 1), ('as-test-kassenwart', 'Kassenwart', 2, NULL, 0)");
        $connection->executeStatement(
            "INSERT INTO semesters_assignment (semester_id, position_id, member_ref, is_discharged) VALUES
            ('as-test-ws11', 'as-test-senior', ?, 1), ('as-test-ws11', 'as-test-consenior', ?, 0), ('as-test-ws11', 'as-test-kassenwart', ?, NULL),
            ('as-test-ss12', 'as-test-senior', ?, NULL), ('as-test-ss12', 'as-test-consenior', ?, 1), ('as-test-ss12', 'as-test-kassenwart', ?, NULL),
            ('as-test-ws12', 'as-test-senior', ?, NULL), ('as-test-ws12', 'as-test-kassenwart', ?, NULL)",
            [$this->weber, $this->schmidt, $this->weber, $this->schmidt, $this->weber, $this->maierhuber, $this->maierhuber, $this->weber],
        );
    }

    protected function tearDown(): void
    {
        $this->removeRows();
        $this->persistence->connection()->executeStatement('DELETE FROM members_member WHERE id IN (?, ?, ?)', [$this->weber, $this->schmidt, $this->maierhuber]);
        parent::tearDown();
    }

    /**
     * `charge:x dechargiert:offen`: Seniors not decided yet; the Kürzel
     * matches exactly, so Conseniors (xx) stay out.
     */
    public function testAKuerzelFilterFindsChargenNotYetDecided(): void
    {
        $page = $this->search(new AssignmentQuery(positions: [new NameFilter(['x'])], kinds: [PositionKind::Charge], discharged: [null]));

        self::assertSame(2, $page->total);
        self::assertSame(['Senior WS 2312/13 Anna Maierhuber', 'Senior SS 2312 Karl Schmidt'], self::rows($page));
        $hit = $page->assignments[0];
        self::assertSame(['as-test-ws12', '2312-10-01', 'as-test-senior', 'x', true, $this->maierhuber, null], [$hit->semesterId, $hit->startsOn, $hit->positionId, $hit->abbreviation, $hit->isCharge, $hit->memberId, $hit->isDischarged]);
        self::assertNull($hit->score, 'Without words there is no score.');
    }

    /**
     * `dechargiert:nein` finds the Chargen recorded as not discharged,
     * `dechargiert:nein,offen` also those not decided yet; never an Amt.
     */
    public function testDischargedFindsEachStateListed(): void
    {
        self::assertSame(['Consenior WS 2311/12 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(discharged: [false]))));
        self::assertSame(['Senior WS 2312/13 Anna Maierhuber', 'Senior SS 2312 Karl Schmidt', 'Consenior WS 2311/12 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(discharged: [false, null]))));
    }

    /**
     * `charge:XX` ignores case; `charge:x charge:xx` means either.
     */
    public function testValuesOfOneFilterAreAlternatives(): void
    {
        self::assertSame(['Consenior SS 2312 Domenik Weber', 'Consenior WS 2311/12 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(positions: [new NameFilter(['XX'])]))));
        self::assertSame(5, $this->search(new AssignmentQuery(positions: [new NameFilter(['x', 'xx'])]))->total);
        self::assertSame(3, $this->search(new AssignmentQuery(positions: [new NameFilter(['Senior'])]))->total, 'charge:Senior matches the name by its word start.');
    }

    /**
     * `mitglied:Weber semester:"WS 2311/12"`: everything Weber held then,
     * by the positions' order.
     */
    public function testMemberAndSemesterFiltersCombine(): void
    {
        $page = $this->search(new AssignmentQuery(members: [new NameFilter(['Weber'])], semesters: [new NameFilter(['WS 2311/12'])]));

        self::assertSame(['Senior WS 2311/12 Domenik Weber', 'Kassenwart WS 2311/12 Domenik Weber'], self::rows($page));
        self::assertSame(['Domenik Weber', true], [$page->assignments[0]->memberName, $page->assignments[0]->isDischarged]);
        self::assertSame(4, $this->search(new AssignmentQuery(members: [new NameFilter(['domenik weber'])]))->total);
    }

    /**
     * Words and the semester filter find the semester in its other
     * spellings: `Winter 12` touches both winters.
     */
    public function testSemesterSpellingsFindEachOther(): void
    {
        self::assertSame(['Kassenwart WS 2312/13 Domenik Weber', 'Kassenwart WS 2311/12 Domenik Weber'], self::rows($this->search(new AssignmentQuery(words: ['Kassenwart', 'Winter']))));
        self::assertSame(3, $this->search(new AssignmentQuery(semesters: [new NameFilter(['WiSe 11/12'])]))->total);
        self::assertSame(3, $this->search(new AssignmentQuery(semesters: [new NameFilter(['Wintersemester 2311/2312'])]))->total);
        self::assertSame(5, $this->search(new AssignmentQuery(semesters: [new NameFilter(['Winter 12'])]))->total);
        self::assertSame(3, $this->search(new AssignmentQuery(semesters: [new NameFilter(['SoSe'])]))->total);
    }

    /**
     * `typ:amt`: only Ämter, newest semester first.
     */
    public function testTheKindLimitsToAemter(): void
    {
        $page = $this->search(new AssignmentQuery(kinds: [PositionKind::Office]));

        self::assertSame(['Kassenwart WS 2312/13 Domenik Weber', 'Kassenwart SS 2312 Anna Maierhuber', 'Kassenwart WS 2311/12 Domenik Weber'], self::rows($page));
        self::assertNull($page->assignments[0]->abbreviation);
        self::assertSame(8, $this->search(new AssignmentQuery(kinds: [PositionKind::Charge, PositionKind::Office]))->total, 'Both kinds are all.');
    }

    /**
     * `nach:`, `vor:`, `ab:`, `bis:`, and `in:` compare the semester's
     * start.
     */
    public function testDateFiltersCompareTheSemesterStart(): void
    {
        $seniors = [new NameFilter(['x'])];
        self::assertSame(['Senior WS 2312/13 Anna Maierhuber', 'Senior SS 2312 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(positions: $seniors, starts: [new DateRange('2312-01-01')]))), 'charge:x nach:2311');
        self::assertSame(['Senior WS 2311/12 Domenik Weber'], self::rows($this->search(new AssignmentQuery(positions: $seniors, starts: [new DateRange(null, '2311-12-31')]))), 'charge:x vor:2312');
        self::assertSame(['Senior WS 2312/13 Anna Maierhuber', 'Senior SS 2312 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(positions: $seniors, starts: [new DateRange('2312-04-01')]))), 'charge:x ab:01.04.2312');
        self::assertSame(['Senior SS 2312 Karl Schmidt', 'Senior WS 2311/12 Domenik Weber'], self::rows($this->search(new AssignmentQuery(positions: $seniors, starts: [new DateRange(null, '2312-04-01')]))), 'charge:x bis:01.04.2312');
        self::assertSame(['Kassenwart WS 2312/13 Domenik Weber', 'Consenior SS 2312 Domenik Weber'], self::rows($this->search(new AssignmentQuery(members: [new NameFilter(['Weber'])], starts: [new DateRange('2312-01-01', '2312-12-31')]))), 'mitglied:Weber in:2312');
    }

    /**
     * `charge:x -mitglied:Weber`: every Senior except Weber; an excluded
     * word does the same.
     */
    public function testANegatedMemberFilterExcludesTheMember(): void
    {
        $expected = ['Senior WS 2312/13 Anna Maierhuber', 'Senior SS 2312 Karl Schmidt'];
        self::assertSame($expected, self::rows($this->search(new AssignmentQuery(members: [new NameFilter(['Weber'], true)], positions: [new NameFilter(['x'])]))));
        self::assertSame($expected, self::rows($this->search(new AssignmentQuery(excluded: ['Weber'], positions: [new NameFilter(['x'])]))));
        self::assertSame(['Senior WS 2312/13 Anna Maierhuber', 'Senior WS 2311/12 Domenik Weber'], self::rows($this->search(new AssignmentQuery(excluded: ['SS'], positions: [new NameFilter(['x'])]))), 'An excluded word also removes semester names.');
    }

    /**
     * `Senior 2312`: the words may match different names; 2312 also
     * finds WS 2311/12, which ends in it. Seniors start a word with
     * "senior", Conseniors only contain it, so they rank lower; equal
     * matches rank the newer semester first.
     */
    public function testWordsMatchAnyNameAndRankByMatch(): void
    {
        $page = $this->search(new AssignmentQuery(words: ['Senior', '2312']));

        self::assertSame(5, $page->total);
        self::assertSame(['Senior WS 2312/13 Anna Maierhuber', 'Senior SS 2312 Karl Schmidt', 'Senior WS 2311/12 Domenik Weber', 'Consenior SS 2312 Domenik Weber', 'Consenior WS 2311/12 Karl Schmidt'], self::rows($page));
        self::assertSame(MatchKind::AllWordStarts, $page->assignments[0]->score?->kind);
        self::assertSame(MatchKind::AllContained, $page->assignments[3]->score?->kind);
        self::assertSame([[0, 6]], $page->assignments[0]->highlights->positionName);
        self::assertSame([[3, 7]], $page->assignments[0]->highlights->semesterName);
        self::assertSame([], $page->assignments[0]->highlights->memberName);
    }

    /**
     * `Weber` matches the member's name, `xx` the Kürzel.
     */
    public function testWordsMatchMemberNamesAndKuerzel(): void
    {
        $page = $this->search(new AssignmentQuery(words: ['Weber']));

        self::assertSame(['Kassenwart WS 2312/13 Domenik Weber', 'Consenior SS 2312 Domenik Weber', 'Senior WS 2311/12 Domenik Weber', 'Kassenwart WS 2311/12 Domenik Weber'], self::rows($page));
        self::assertSame([[8, 13]], $page->assignments[0]->highlights->memberName);
        self::assertSame(['Consenior SS 2312 Domenik Weber', 'Consenior WS 2311/12 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(words: ['xx']))));
    }

    /**
     * `Kassenwrt` matches nothing exactly, so close names come as guesses;
     * member names also by how they sound. Filter values are never
     * guessed, so `mitglied:Meyerhuber` finds nothing.
     */
    public function testTyposFindGuesses(): void
    {
        $page = $this->search(new AssignmentQuery(words: ['Kassenwrt']));

        self::assertSame(3, $page->total);
        self::assertSame(MatchKind::Guess, $page->assignments[0]->score?->kind);
        self::assertSame([[0, 10]], $page->assignments[0]->highlights->positionName);
        self::assertSame([], self::rows($this->search(new AssignmentQuery(members: [new NameFilter(['Meyerhuber'])]))));
        self::assertSame(MatchKind::Guess, $this->search(new AssignmentQuery(words: ['Mayrhuber']))->assignments[0]->score?->kind);
        self::assertSame(0, $this->search(new AssignmentQuery(phrases: ['Kassenwrt']))->total, 'A phrase is never guessed.');
    }

    /**
     * The default order pages newest semester first, then by the
     * positions' order; the total counts every page. Sorts by field
     * follow their direction.
     */
    public function testPagesInTheDefaultOrderAndSorts(): void
    {
        $page = $this->search(new AssignmentQuery(offset: 2, limit: 2));

        self::assertSame(8, $page->total);
        self::assertSame(['Senior SS 2312 Karl Schmidt', 'Consenior SS 2312 Domenik Weber'], self::rows($page));
        self::assertSame(['Senior WS 2311/12 Domenik Weber', 'Consenior WS 2311/12 Karl Schmidt'], self::rows($this->search(new AssignmentQuery(sort: AssignmentSort::Semester, direction: SortDirection::Ascending, limit: 2))));
        self::assertSame(['Kassenwart WS 2312/13 Domenik Weber', 'Kassenwart SS 2312 Anna Maierhuber'], self::rows($this->search(new AssignmentQuery(sort: AssignmentSort::Position, direction: SortDirection::Descending, limit: 2))));
        $byMember = array_map(static fn (AssignmentHit $hit): string => $hit->memberName, $this->search(new AssignmentQuery(sort: AssignmentSort::Member, direction: SortDirection::Ascending))->assignments);
        self::assertCount(8, $byMember);
        $groups = array_values(array_filter($byMember, static fn (string $name, int $index): bool => 0 === $index || $byMember[$index - 1] !== $name, ARRAY_FILTER_USE_BOTH));
        self::assertCount(3, $groups, 'The member sort keeps each member together.');
    }

    public function testSearchingNeedsSemestersViewAndMemberNames(): void
    {
        foreach ([['members.view'], ['semesters.view']] as $permissions) {
            $security = new Security(new NullLogger());
            $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));

            $page = $this->facade($security)->searchAssignments(new AssignmentQuery(words: ['Weber']));

            self::assertInstanceOf(SearchAssignmentsDenied::class, $page, implode(', ', $permissions));
        }
    }

    /**
     * Searches as a user with semesters.view and members.view, limited to
     * the test's semesters.
     */
    private function search(AssignmentQuery $query): AssignmentPage
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['semesters.view', 'members.view']));
        $page = $this->facade($security)->searchAssignments(new AssignmentQuery(
            $query->words,
            $query->phrases,
            $query->excluded,
            $query->members,
            $query->semesters,
            $query->positions,
            $query->kinds,
            $query->discharged,
            [new DateRange(self::FIRST_DAY), ...$query->starts],
            $query->sort,
            $query->direction,
            $query->offset,
            $query->limit,
        ));
        self::assertInstanceOf(AssignmentPage::class, $page);

        return $page;
    }

    /**
     * Each assignment as "<position> <semester> <member>".
     *
     * @return list<string>
     */
    private static function rows(AssignmentPage $page): array
    {
        return array_map(static fn (AssignmentHit $hit): string => "{$hit->positionName} {$hit->semesterName} {$hit->memberName}", $page->assignments);
    }

    private function member(string $firstName, string $lastName): string
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        $member = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())->saveMember(null, $firstName, $lastName, $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $member);

        return $member->id;
    }

    private function facade(Security $security): SemestersFacade
    {
        return new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())));
    }

    private function removeRows(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id LIKE 'as-test-%'");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id LIKE 'as-test-%'");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id LIKE 'as-test-%'");
    }
}
