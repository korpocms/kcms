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
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\DateRange;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterHit;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterPage;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterQuery;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterSort;
use Kcms\Features\Semesters\Domain\PublicApi\SortDirection;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The semester search of PRD 011 against the database, with the examples
 * of docs/research/omni-search-queries.md. The semesters lie in the
 * years 2300 to 2302, so every query limits the start to them; the
 * newest of them is open. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemesterSearchTest extends DatabaseTestCase
{
    /** Every query starts here, so semesters of other tests stay out. */
    private const string FIRST_DAY = '2300-01-01';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeRows();
        $this->persistence->connection()->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('ss-test-jub', 'Jubiläumssemester 2300', '2300-04-01'),
            ('ss-test-ss01', 'SS 2301', '2301-04-01'),
            ('ss-test-ws01', 'WS 2301/02', '2301-10-01'),
            ('ss-test-ss02', 'SS 2302', '2302-04-01'),
            ('ss-test-ws02', 'WS 2302/03', '2302-10-01')");
    }

    protected function tearDown(): void
    {
        $this->removeRows();
        parent::tearDown();
    }

    /**
     * `typ:semester 2302`: the semesters with the word and the winter
     * semester that ends in the year, equally good, so the newer first,
     * with the word highlighted.
     */
    public function testAWordFindsTheNamesItStartsAWordOfNewestFirst(): void
    {
        $page = $this->search(new SemesterQuery(words: ['2302']));

        self::assertSame(3, $page->total);
        self::assertSame(['WS 2302/03', 'SS 2302', 'WS 2301/02'], self::names($page));
        self::assertSame(MatchKind::AllWordStarts, $page->semesters[0]->score?->kind);
        self::assertSame([[3, 7]], $page->semesters[0]->highlights);
        self::assertSame([[3, 7]], $page->semesters[1]->highlights);
        self::assertSame([[8, 10]], $page->semesters[2]->highlights);
    }

    /**
     * WS, WiSe, Winter, and Wintersemester mean the same, as do the
     * summer spellings; a year pair matches in every way of writing it.
     */
    public function testSemesterSpellingsFindEachOther(): void
    {
        self::assertSame(['WS 2302/03', 'WS 2301/02'], self::names($this->search(new SemesterQuery(words: ['Wintersemester']))));
        self::assertSame(['SS 2302', 'SS 2301'], self::names($this->search(new SemesterQuery(words: ['SoSe']))), 'Not Jubiläumssemester.');
        self::assertSame(['WS 2301/02', 'WS 2302/03'], self::names($this->search(new SemesterQuery(words: ['winter', '02']))), 'winter 02 touches two winters; 02 starts a word only in the first.');
        self::assertSame(['WS 2302/03', 'WS 2301/02'], self::names($this->search(new SemesterQuery(words: ['WiSe', '2302']))));
        self::assertSame(['WS 2301/02'], self::names($this->search(new SemesterQuery(words: ['2301/2302']))));
        self::assertSame(['SS 2302'], self::names($this->search(new SemesterQuery(words: ['2302'], excluded: ['Winter']))));
        self::assertSame([[0, 2]], $this->search(new SemesterQuery(words: ['Winter']))->semesters[0]->highlights);
    }

    /**
     * `"WS 2301/02"`: a phrase equal to the name is exact.
     */
    public function testAPhraseEqualToTheNameIsExact(): void
    {
        $page = $this->search(new SemesterQuery(phrases: ['WS 2301/02']));

        self::assertSame(['WS 2301/02'], self::names($page));
        self::assertSame(MatchKind::Exact, $page->semesters[0]->score?->kind);
        self::assertSame([[0, 10]], $page->semesters[0]->highlights);
        self::assertSame('2301-10-01', $page->semesters[0]->startsOn);
        self::assertSame('2302-03-31', $page->semesters[0]->endsOn);
    }

    /**
     * `2302 -WS`: an excluded word removes the names it starts a word of.
     */
    public function testAnExcludedWordRemovesItsNames(): void
    {
        self::assertSame(['SS 2302'], self::names($this->search(new SemesterQuery(words: ['2302'], excluded: ['WS']))));
        self::assertSame(['SS 2302', 'SS 2301'], self::names($this->search(new SemesterQuery(words: ['SS'], excluded: ['Jubiläumssemester 2300']))), 'An excluded phrase.');
    }

    /**
     * `nach:`, `vor:`, `ab:`, `bis:`, and `in:` compare the start.
     */
    public function testDateFiltersCompareTheStart(): void
    {
        self::assertSame(['WS 2302/03', 'SS 2302'], self::names($this->search(new SemesterQuery(starts: [new DateRange('2302-01-01')]))), 'nach:2301');
        self::assertSame(['WS 2301/02', 'SS 2301', 'Jubiläumssemester 2300'], self::names($this->search(new SemesterQuery(starts: [new DateRange(null, '2301-12-31')]))), 'vor:2302');
        self::assertSame(['WS 2302/03', 'SS 2302'], self::names($this->search(new SemesterQuery(starts: [new DateRange('2302-04-01')]))), 'ab:01.04.2302');
        self::assertSame(['SS 2302', 'WS 2301/02', 'SS 2301', 'Jubiläumssemester 2300'], self::names($this->search(new SemesterQuery(starts: [new DateRange(null, '2302-04-01')]))), 'bis:01.04.2302');
        self::assertSame(['SS 2301'], self::names($this->search(new SemesterQuery(starts: [new DateRange('2301-01-01', '2301-06-30')]))), 'in:06.2301 needs both ends');
    }

    /**
     * `endet-ab:` and `endet-vor:` compare the end. The newest semester has
     * none and counts as not ended: `endet-ab:` finds it, `endet-vor:`
     * does not (the "Laufende und kommende" and "Vergangene" controls).
     */
    public function testEndFiltersTreatTheNewestSemesterAsNotEnded(): void
    {
        self::assertSame(['WS 2302/03', 'SS 2302'], self::names($this->search(new SemesterQuery(ends: [new DateRange('2302-09-30')]))), 'endet-ab:30.09.2302');
        self::assertSame(['SS 2302', 'WS 2301/02', 'SS 2301', 'Jubiläumssemester 2300'], self::names($this->search(new SemesterQuery(ends: [new DateRange(null, '2302-09-30')]))), 'endet-bis:30.09.2302');
        self::assertSame(['WS 2301/02'], self::names($this->search(new SemesterQuery(ends: [new DateRange('2302-01-01', '2302-12-31')], starts: [new DateRange(null, '2301-12-31')]))), 'endet-in:2302 vor:2302');
        self::assertSame([], self::names($this->search(new SemesterQuery(phrases: ['WS 2302/03'], ends: [new DateRange('2302-10-01', '2399-12-31')]))), 'An end range with a last day never includes the open semester.');
    }

    /**
     * `sort:start-auf` pages the semesters oldest first; the total counts
     * all of them.
     */
    public function testTheStartSortPagesAndCountsAll(): void
    {
        $page = $this->search(new SemesterQuery(sort: SemesterSort::Start, direction: SortDirection::Ascending, offset: 1, limit: 2));

        self::assertSame(5, $page->total);
        self::assertSame(['SS 2301', 'WS 2301/02'], self::names($page));
        self::assertNull($page->semesters[0]->score, 'Without words there is no score.');
        self::assertSame(['SS 2302', 'SS 2301'], self::names($this->search(new SemesterQuery(words: ['SS'], sort: SemesterSort::Start, limit: 2))));
    }

    /**
     * `Jubilaumsemester`, with an s missing, matches nothing exactly, so
     * the close name comes as a guess. A phrase is never guessed.
     */
    public function testATypoFindsAGuess(): void
    {
        $page = $this->search(new SemesterQuery(words: ['Jubilaumsemester']));

        self::assertSame(['Jubiläumssemester 2300'], self::names($page));
        self::assertSame(1, $page->total);
        $score = $page->semesters[0]->score;
        self::assertNotNull($score);
        self::assertSame(MatchKind::Guess, $score->kind);
        self::assertSame(1, $score->distance);
        self::assertSame([[0, 17]], $page->semesters[0]->highlights);
        self::assertSame([], self::names($this->search(new SemesterQuery(phrases: ['Jubilaumsemester 2300']))));
    }

    public function testSearchingNeedsSemestersView(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.view']));

        $page = $this->facade($security)->searchSemesters(new SemesterQuery(words: ['2302']));

        self::assertInstanceOf(SearchSemestersDenied::class, $page);
        self::assertFalse($page->principalIsAnonymous);
    }

    /**
     * Searches as a user with semesters.view, limited to the test's
     * semesters unless the query names its own start ranges.
     */
    private function search(SemesterQuery $query): SemesterPage
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['semesters.view']));
        $page = $this->facade($security)->searchSemesters(new SemesterQuery(
            $query->words,
            $query->phrases,
            $query->excluded,
            [new DateRange(self::FIRST_DAY), ...$query->starts],
            $query->ends,
            $query->sort,
            $query->direction,
            $query->offset,
            $query->limit,
        ));
        self::assertInstanceOf(SemesterPage::class, $page);

        return $page;
    }

    /**
     * @return list<string>
     */
    private static function names(SemesterPage $page): array
    {
        return array_map(static fn (SemesterHit $hit): string => $hit->displayName, $page->semesters);
    }

    private function facade(Security $security): SemestersFacade
    {
        return new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())));
    }

    private function removeRows(): void
    {
        $this->persistence->connection()->executeStatement("DELETE FROM semesters_semester WHERE id LIKE 'ss-test-%'");
    }
}
