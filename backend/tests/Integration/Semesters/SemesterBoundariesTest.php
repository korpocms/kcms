<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Semesters;

use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSemesterRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersSettingsView;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterView;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * A semester has only a start date and lasts until the next semester
 * starts (PRD 005), against the database: the end is derived, the
 * positions held on a day are those of the semester that started last by
 * that day, and no two semesters start on the same day. Without a
 * handover period, the positions held on a day follow these hard
 * boundaries. The test uses semesters in 2178 and 2179 and removes them,
 * and puts the handover period back.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemesterBoundariesTest extends DatabaseTestCase
{
    private const string MEMBER = 'bt-test-member';

    private int $savedHandoverDays = 28;

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeLeftoverTestRows();
        $settings = $this->semesters()->settings();
        self::assertInstanceOf(SemestersSettingsView::class, $settings);
        $this->savedHandoverDays = $settings->handoverDays;
        self::assertNull($this->semesters()->saveSettings(0));
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('bt-test-ws', 'WS 2178/79', '2178-10-01'), ('bt-test-ss', 'SS 2179', '2179-04-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES
            ('bt-test-senior', 'Senior', 0, 'x', 1), ('bt-test-kassenwart', 'Kassenwart', 1, NULL, 0)");
        $connection->executeStatement("INSERT INTO semesters_assignment (semester_id, position_id, member_ref) VALUES
            ('bt-test-ws', 'bt-test-senior', ?), ('bt-test-ss', 'bt-test-kassenwart', ?)", [self::MEMBER, self::MEMBER]);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM semesters_assignment WHERE member_ref = ?', [self::MEMBER]);
        $connection->executeStatement("DELETE FROM semesters_position WHERE id IN ('bt-test-senior', 'bt-test-kassenwart')");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE starts_on BETWEEN '2178-01-01' AND '2179-12-31'");
        $connection->executeStatement('UPDATE semesters_settings SET handover_days = ? WHERE id = 1', [$this->savedHandoverDays]);
        parent::tearDown();
    }

    public function testASemesterEndsTheDayBeforeTheNextStartsAndTheNewestIsOpen(): void
    {
        self::assertSame([['WS 2178/79', '2178-10-01', '2179-03-31'], ['SS 2179', '2179-04-01', null]], $this->periods());
    }

    public function testThePositionsHeldOnADayAreThoseOfTheSemesterThatStartedLastByThen(): void
    {
        self::assertSame([], $this->heldOn('2178-09-30'), 'Before the first semester starts.');
        self::assertSame(['Senior'], $this->heldOn('2178-10-01'), 'On the first day.');
        self::assertSame(['Senior'], $this->heldOn('2179-03-31'), 'On the last day.');
        self::assertSame(['Kassenwart'], $this->heldOn('2179-04-01'), 'On the first day of the next semester.');
        self::assertSame(['Kassenwart'], $this->heldOn('2179-12-31'), 'The newest semester is open.');
    }

    public function testNoTwoSemestersStartOnTheSameDay(): void
    {
        $semesters = $this->semesters();

        self::assertSame(SaveSemesterRefused::StartDateTaken, $semesters->saveSemester(null, 'Doppelt', '2179-04-01'));
        self::assertSame(SaveSemesterRefused::StartDateTaken, $semesters->saveSemester('bt-test-ss', 'SS 2179', '2178-10-01'));
        self::assertEquals(new SemesterView('bt-test-ws', 'WS 2178/79 neu', '2178-10-01', '2179-03-31'), $semesters->saveSemester('bt-test-ws', 'WS 2178/79 neu', '2178-10-01'), 'A semester keeps its own start.');
    }

    public function testASemesterInBetweenEndsTheOneBefore(): void
    {
        $saved = $this->semesters()->saveSemester(null, 'Zwischen', '2179-01-01');

        self::assertInstanceOf(SemesterView::class, $saved);
        self::assertSame('2179-03-31', $saved->endsOn);
        self::assertSame([['WS 2178/79', '2178-10-01', '2178-12-31'], ['Zwischen', '2179-01-01', '2179-03-31'], ['SS 2179', '2179-04-01', null]], $this->periods());
        self::assertSame([], $this->heldOn('2179-01-01'), 'The Senior of the winter semester no longer holds it.');
    }

    /**
     * @return list<string> the names of the positions the member holds on the day
     */
    private function heldOn(string $day): array
    {
        $positions = $this->semesters()->positionsHeldOn(self::MEMBER, $day);
        self::assertIsList($positions);

        return array_map(static fn (PositionView $position): string => $position->displayName, $positions);
    }

    /**
     * @return list<array{string, string, ?string}> name, start, and end of the test's semesters, oldest first
     */
    private function periods(): array
    {
        $semesters = $this->semesters()->semesters();
        self::assertIsList($semesters);
        $periods = [];
        foreach (array_reverse($semesters) as $semester) {
            if ($semester->startsOn >= '2178-01-01' && $semester->startsOn <= '2179-12-31') {
                $periods[] = [$semester->displayName, $semester->startsOn, $semester->endsOn];
            }
        }

        return $periods;
    }

    private function semesters(): SemestersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['semesters.view', 'semesters.manage', 'members.view']));

        return new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())));
    }
}
