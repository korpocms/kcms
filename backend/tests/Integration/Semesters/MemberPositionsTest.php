<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Semesters;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\PublicApi\MemberPositionView;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The positions a member held, for the profile page, against the
 * database: every logged-in user reads them, a visitor does not. The test
 * removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberPositionsTest extends DatabaseTestCase
{
    private const string MEMBER = 'mp-test-member';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on, ends_on) VALUES
            ('mp-test-ws', 'WS 2188/89', '2188-10-01', '2189-03-31'), ('mp-test-ss', 'SS 2189', '2189-04-01', '2189-09-30')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge) VALUES
            ('mp-test-senior', 'Senior', 0, 'x', 1), ('mp-test-kassenwart', 'Kassenwart', 1, NULL, 0)");
        $connection->executeStatement("INSERT INTO semesters_assignment (semester_id, position_id, member_ref, is_discharged) VALUES
            ('mp-test-ss', 'mp-test-kassenwart', ?, 0), ('mp-test-ws', 'mp-test-senior', ?, 1), ('mp-test-ws', 'mp-test-kassenwart', 'mp-test-other', 0)", [self::MEMBER, self::MEMBER]);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id IN ('mp-test-ws', 'mp-test-ss')");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id IN ('mp-test-senior', 'mp-test-kassenwart')");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id IN ('mp-test-ws', 'mp-test-ss')");
        parent::tearDown();
    }

    public function testEveryLoggedInUserReadsThePositionsByTheSemesterStart(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));

        $positions = $this->semesters($security)->positionsOfMember(self::MEMBER);

        self::assertIsList($positions);
        self::assertEquals([
            new MemberPositionView('WS 2188/89', '2188-10-01', '2189-03-31', 'mp-test-senior', 'Senior', true, true, false),
            new MemberPositionView('SS 2189', '2189-04-01', '2189-09-30', 'mp-test-kassenwart', 'Kassenwart', false, false, true),
        ], $positions);
    }

    public function testAVisitorIsDenied(): void
    {
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());

        $positions = $this->semesters($visitor)->positionsOfMember(self::MEMBER);

        self::assertInstanceOf(PositionsOfMemberDenied::class, $positions);
        self::assertTrue($positions->principalIsAnonymous);
    }

    /**
     * A facade whose today lies in the summer semester 2189.
     */
    private function semesters(Security $security): SemestersFacade
    {
        return new SemestersFacade($this->persistence, $security, new NullLogger(), new class implements MemberDirectory {
            #[\NoDiscard]
            public function members(): array
            {
                return [];
            }
        }, new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2189-06-15 12:00:00', new \DateTimeZone('UTC'));
            }
        });
    }
}
