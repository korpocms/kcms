<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Semesters;

use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\MemberPositionView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The positions a member held, for the profile page, against the
 * database: every logged-in user reads them for the members they may see,
 * a visitor does not. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberPositionsTest extends DatabaseTestCase
{
    private string $member = '';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeLeftoverTestRows();
        $member = $this->members()->saveMember(null, 'Paul', 'Posten', $this->testStatus(), '2000-01-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->member = $member->id;
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('mp-test-ws', 'WS 2188/89', '2188-10-01'), ('mp-test-ss', 'SS 2189', '2189-04-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES
            ('mp-test-senior', 'Senior', 0, 'x', 1), ('mp-test-kassenwart', 'Kassenwart', 1, NULL, 0)");
        $connection->executeStatement("INSERT INTO semesters_assignment (semester_id, position_id, member_ref, is_discharged) VALUES
            ('mp-test-ss', 'mp-test-kassenwart', ?, NULL), ('mp-test-ws', 'mp-test-senior', ?, 1), ('mp-test-ws', 'mp-test-kassenwart', 'mp-test-other', NULL)", [$this->member, $this->member]);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id IN ('mp-test-ws', 'mp-test-ss')");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id IN ('mp-test-senior', 'mp-test-kassenwart')");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id IN ('mp-test-ws', 'mp-test-ss')");
        $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$this->member]);
        parent::tearDown();
    }

    /**
     * The winter semester ends the day before the summer semester starts;
     * the summer semester is the newest, so it is open.
     */
    public function testEveryLoggedInUserReadsThePositionsByTheSemesterStart(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));

        $positions = $this->semesters($security)->positionsOfMember($this->member);

        self::assertIsList($positions);
        self::assertEquals([
            new MemberPositionView('mp-test-ws', 'WS 2188/89', '2188-10-01', '2189-03-31', 'mp-test-senior', 'Senior', 'x', true, true, false),
            new MemberPositionView('mp-test-ss', 'SS 2189', '2189-04-01', null, 'mp-test-kassenwart', 'Kassenwart', null, false, false, true),
        ], $positions);
    }

    public function testAVisitorIsDenied(): void
    {
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());

        $positions = $this->semesters($visitor)->positionsOfMember($this->member);

        self::assertInstanceOf(PositionsOfMemberDenied::class, $positions);
        self::assertTrue($positions->principalIsAnonymous);
    }

    public function testAMemberTheCallerMayNotSeeIsUnknown(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $viewer = new Security(new NullLogger());
        $viewer->authenticate(Principal::user(TestUserReference::of('u-2'), ['members.view']));
        self::assertInstanceOf(MemberDetails::class, $this->members()->saveDates($this->member, '2020-01-01', null));

        self::assertSame(PositionsOfMemberRefused::UnknownMember, $this->semesters($security)->positionsOfMember('no-such-member'));
        self::assertSame(PositionsOfMemberRefused::UnknownMember, $this->semesters($security)->positionsOfMember($this->member), 'Who left needs members.view.');
        self::assertIsList($this->semesters($viewer)->positionsOfMember($this->member));
    }

    private function members(): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));

        return new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
    }

    /**
     * A facade whose today lies in the summer semester 2189.
     */
    private function semesters(Security $security): SemestersFacade
    {
        return new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory(new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger())), new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2189-06-15 12:00:00', new \DateTimeZone('UTC'));
            }
        });
    }
}
