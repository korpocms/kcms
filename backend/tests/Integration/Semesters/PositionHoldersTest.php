<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Semesters;

use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\PositionView;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersSettingsView;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\NullLogger;

/**
 * The positions all members hold on a day, read at once, are those
 * positionsHeldOn() reads for each of them, against the database and with
 * a handover period of 28 days. The test uses the semesters 2185 and
 * 2185/86, the newest, removes its rows, and puts the handover period
 * back.
 *
 * @internal
 *
 * @coversNothing
 */
final class PositionHoldersTest extends DatabaseTestCase
{
    private const string OUTGOING = 'ph-test-outgoing';

    private const string INCOMING = 'ph-test-incoming';

    /** Holds the same position in both semesters, and others next to it. */
    private const string BOTH = 'ph-test-both';

    private const string DISCHARGED = 'ph-test-discharged';

    private const string WITHOUT = 'ph-test-without';

    private const array MEMBERS = [self::BOTH, self::DISCHARGED, self::INCOMING, self::OUTGOING, self::WITHOUT];

    private int $savedHandoverDays = 28;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->removeLeftoverTestRows();
        $settings = $this->semesters()->settings();
        self::assertInstanceOf(SemestersSettingsView::class, $settings);
        $this->savedHandoverDays = $settings->handoverDays;
        self::assertNull($this->semesters()->saveSettings(28));
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('ph-test-ss', 'SS 2185', '2185-04-01'), ('ph-test-ws', 'WS 2185/86', '2185-10-01')");
        // The IDs sort differently from the sort order.
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge, is_archived) VALUES
            ('ph-test-senior', 'Senior', 0, 'x', 1, 0), ('ph-test-kasse', 'Kassenwart', 1, NULL, 0, 0), ('ph-test-archived', 'Archivar', 2, NULL, 0, 1)");
        $connection->executeStatement(
            "INSERT INTO semesters_assignment (semester_id, position_id, member_ref, is_discharged) VALUES
            ('ph-test-ss', 'ph-test-senior', ?, NULL), ('ph-test-ws', 'ph-test-senior', ?, NULL),
            ('ph-test-ss', 'ph-test-kasse', ?, NULL), ('ph-test-ws', 'ph-test-kasse', ?, NULL),
            ('ph-test-ws', 'ph-test-senior', ?, NULL), ('ph-test-ws', 'ph-test-archived', ?, NULL),
            ('ph-test-ss', 'ph-test-senior', ?, 1), ('ph-test-ss', 'ph-test-kasse', ?, 0)",
            [self::OUTGOING, self::INCOMING, self::BOTH, self::BOTH, self::BOTH, self::BOTH, self::DISCHARGED, self::DISCHARGED],
        );
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id IN ('ph-test-ss', 'ph-test-ws')");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id IN ('ph-test-senior', 'ph-test-kasse', 'ph-test-archived')");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id IN ('ph-test-ss', 'ph-test-ws')");
        $connection->executeStatement('UPDATE semesters_settings SET handover_days = ? WHERE id = 1', [$this->savedHandoverDays]);
        parent::tearDown();
    }

    /**
     * @param array<string, list<string>> $expected
     */
    #[DataProvider('days')]
    public function testTheHoldersAreThePositionsEachMemberHolds(string $day, array $expected): void
    {
        $semesters = $this->semesters();
        $holders = $semesters->positionHoldersOn($day);
        self::assertIsArray($holders);

        self::assertSame($expected, array_intersect_key($holders, array_flip(self::MEMBERS)));
        foreach (self::MEMBERS as $member) {
            $positions = $semesters->positionsHeldOn($member, $day);
            self::assertIsList($positions);
            self::assertSame(array_map(static fn (PositionView $position): string => $position->id, $positions), $holders[$member] ?? [], $member);
        }
    }

    /**
     * @return iterable<string, array{string, array<string, list<string>>}>
     */
    public static function days(): iterable
    {
        $summer = [
            self::BOTH => ['ph-test-kasse'],
            self::DISCHARGED => ['ph-test-senior', 'ph-test-kasse'],
            self::OUTGOING => ['ph-test-senior'],
        ];
        $winter = [
            self::BOTH => ['ph-test-senior', 'ph-test-kasse', 'ph-test-archived'],
            self::INCOMING => ['ph-test-senior'],
        ];
        $handover = [
            self::BOTH => ['ph-test-senior', 'ph-test-kasse', 'ph-test-archived'],
            self::DISCHARGED => ['ph-test-senior', 'ph-test-kasse'],
            self::INCOMING => ['ph-test-senior'],
            self::OUTGOING => ['ph-test-senior'],
        ];

        yield 'before the soft start of the summer semester' => ['2185-03-03', []];

        yield 'on the soft start of the summer semester' => ['2185-03-04', $summer];

        yield 'on the last day before the handover' => ['2185-09-02', $summer];

        yield 'on the first day of the handover' => ['2185-09-03', $handover];

        yield 'on the last day of the summer semester' => ['2185-09-30', $handover];

        yield 'on the first day of the winter semester' => ['2185-10-01', $handover];

        yield 'on the last day of the handover' => ['2185-10-28', $handover];

        yield 'after the handover' => ['2185-10-29', $winter];

        yield 'long after the newest semester started' => ['2195-01-01', $winter];
    }

    public function testTheNumberOfQueriesDoesNotGrowWithTheMembers(): void
    {
        $semesters = $this->semesters();
        $before = $this->selects();
        self::assertIsArray($semesters->positionHoldersOn('2185-10-01'));

        self::assertSame(2, $this->selects() - $before, 'One for the handover period and one for all four holders.');
    }

    /**
     * How many SELECT statements the connection has run.
     */
    private function selects(): int
    {
        $row = $this->persistence->connection()->fetchNumeric("SHOW SESSION STATUS LIKE 'Com_select'");
        self::assertIsArray($row);
        self::assertIsNumeric($row[1]);

        return (int) $row[1];
    }

    private function semesters(): SemestersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-ph'), ['semesters.view', 'semesters.manage']));

        return new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())));
    }
}
