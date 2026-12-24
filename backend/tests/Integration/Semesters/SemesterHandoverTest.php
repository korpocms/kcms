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
use Kcms\Features\Semesters\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersSettingsView;
use Kcms\Features\Semesters\Domain\PublicApi\SettingsDenied;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * Outgoing and incoming office holders both keep the permissions of
 * their position during the handover period around the turn of the
 * semester (PRD 005), against the database. The outgoing Fuchsmajor
 * holds the position in the summer semester 2180, the incoming one in the
 * winter semester 2180/81, the newest. The test removes its rows and puts
 * the handover period back.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemesterHandoverTest extends DatabaseTestCase
{
    private const string OUTGOING = 'ho-test-outgoing';

    private const string INCOMING = 'ho-test-incoming';

    private int $savedHandoverDays = 28;

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeLeftoverTestRows();
        $settings = $this->semesters(['semesters.manage'])->settings();
        self::assertInstanceOf(SemestersSettingsView::class, $settings);
        $this->savedHandoverDays = $settings->handoverDays;
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('ho-test-ss', 'SS 2180', '2180-04-01'), ('ho-test-ws', 'WS 2180/81', '2180-10-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES
            ('ho-test-fm', 'Fuchsmajor', 0, 'FM', 1)");
        $connection->executeStatement("INSERT INTO semesters_assignment (semester_id, position_id, member_ref) VALUES
            ('ho-test-ss', 'ho-test-fm', ?), ('ho-test-ws', 'ho-test-fm', ?)", [self::OUTGOING, self::INCOMING]);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM semesters_assignment WHERE member_ref IN (?, ?)', [self::OUTGOING, self::INCOMING]);
        $connection->executeStatement("DELETE FROM semesters_position WHERE id = 'ho-test-fm'");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id IN ('ho-test-ss', 'ho-test-ws')");
        $connection->executeStatement('UPDATE semesters_settings SET handover_days = ? WHERE id = 1', [$this->savedHandoverDays]);
        parent::tearDown();
    }

    public function testBothFuchsmajoreHoldThePositionWithinTheHandoverAroundTheTurn(): void
    {
        self::assertNull($this->semesters(['semesters.manage'])->saveSettings(28));

        self::assertSame([], $this->holders('2180-03-03'), 'Before the soft start of the summer semester.');
        self::assertSame([self::OUTGOING], $this->holders('2180-03-04'), 'The handover period before the start.');
        self::assertSame([self::OUTGOING], $this->holders('2180-09-02'), 'Before the handover.');
        self::assertSame([self::OUTGOING, self::INCOMING], $this->holders('2180-09-03'), 'The handover starts 28 days before the turn.');
        self::assertSame([self::OUTGOING, self::INCOMING], $this->holders('2180-10-01'), 'On the first day of the new semester.');
        self::assertSame([self::OUTGOING, self::INCOMING], $this->holders('2180-10-28'), 'The last day of the handover.');
        self::assertSame([self::INCOMING], $this->holders('2180-10-29'), 'After the handover.');
        self::assertSame([self::INCOMING], $this->holders('2190-01-01'), 'The newest semester has no soft end.');
    }

    public function testNoHandoverKeepsTheHardBoundaries(): void
    {
        self::assertNull($this->semesters(['semesters.manage'])->saveSettings(0));

        self::assertSame([], $this->holders('2180-03-31'));
        self::assertSame([self::OUTGOING], $this->holders('2180-04-01'));
        self::assertSame([self::OUTGOING], $this->holders('2180-09-30'));
        self::assertSame([self::INCOMING], $this->holders('2180-10-01'));
    }

    public function testTheHandoverPeriodIsSavedBetween0And90Days(): void
    {
        $semesters = $this->semesters(['semesters.manage']);

        self::assertNull($semesters->saveSettings(90));
        self::assertEquals(new SemestersSettingsView(90), $semesters->settings());
        self::assertSame(SaveSettingsRefused::HandoverDaysOutOfRange, $semesters->saveSettings(91));
        self::assertSame(SaveSettingsRefused::HandoverDaysOutOfRange, $semesters->saveSettings(-1));
        self::assertEquals(new SemestersSettingsView(90), $semesters->settings(), 'A refused period changes nothing.');
        self::assertNull($semesters->saveSettings(0));
        self::assertEquals(new SemestersSettingsView(0), $semesters->settings());
    }

    public function testTheSettingsNeedSemestersManage(): void
    {
        $viewer = $this->semesters(['semesters.view']);

        self::assertInstanceOf(SettingsDenied::class, $viewer->settings());
        self::assertInstanceOf(SaveSettingsDenied::class, $viewer->saveSettings(14));
        self::assertEquals(new SemestersSettingsView($this->savedHandoverDays), $this->semesters(['semesters.manage'])->settings());
    }

    /**
     * @return list<string> the test's members that have the Fuchsmajor's permissions on the day
     */
    private function holders(string $day): array
    {
        $holders = [];
        foreach ([self::OUTGOING, self::INCOMING] as $member) {
            $positions = $this->semesters([])->positionsHeldOn($member, $day);
            self::assertIsList($positions);
            if ([] !== $positions) {
                self::assertSame('ho-test-fm', $positions[0]->id);
                $holders[] = $member;
            }
        }

        return $holders;
    }

    /**
     * @param list<string> $permissions
     */
    private function semesters(array $permissions): SemestersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-ho'), [...$permissions, 'members.view']));

        return new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())));
    }
}
