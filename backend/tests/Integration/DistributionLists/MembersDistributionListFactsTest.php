<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\DistributionLists;

use Kcms\App\Workflows\MembersDistributionListFacts;
use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\PositionsFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\NullLogger;

/**
 * The members with the positions they hold today as the Verteiler get
 * them, with a handover period of 28 days around the turn of the
 * semesters 2185 and 2185/86. The test removes its rows and puts the
 * handover period back.
 *
 * @internal
 *
 * @coversNothing
 */
final class MembersDistributionListFactsTest extends DatabaseTestCase
{
    private const string LAST_NAME = 'Faktentest';

    private int $savedHandoverDays = 28;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->removeTestRows();
        $connection = $this->persistence->connection();
        $days = $connection->fetchOne('SELECT handover_days FROM semesters_settings WHERE id = 1');
        self::assertIsNumeric($days);
        $this->savedHandoverDays = (int) $days;
        $connection->executeStatement('UPDATE semesters_settings SET handover_days = 28 WHERE id = 1');
        $connection->executeStatement("INSERT INTO semesters_semester (id, display_name, starts_on) VALUES
            ('dlf-ss', 'SS 2185', '2185-04-01'), ('dlf-ws', 'WS 2185/86', '2185-10-01')");
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge, is_archived) VALUES
            ('dlf-fm', 'Fuchsmajor', 0, 'FM', 1, 0), ('dlf-kw', 'Kassenwart', 1, NULL, 0, 0), ('dlf-archivar', 'Archivar', 2, NULL, 0, 1)");
        foreach (['Alt', 'Neu', 'Ohne'] as $firstName) {
            $connection->executeStatement('INSERT INTO members_member (id, first_name, last_name, created_at) VALUES (?, ?, ?, ?)', ['dlf-'.strtolower($firstName), $firstName, self::LAST_NAME, '2026-12-21 12:00:00']);
        }
        $connection->executeStatement("INSERT INTO semesters_assignment (semester_id, position_id, member_ref) VALUES
            ('dlf-ss', 'dlf-fm', 'dlf-alt'), ('dlf-ws', 'dlf-fm', 'dlf-neu'), ('dlf-ws', 'dlf-kw', 'dlf-neu')");
    }

    protected function tearDown(): void
    {
        $this->removeTestRows();
        $this->persistence->connection()->executeStatement('UPDATE semesters_settings SET handover_days = ? WHERE id = 1', [$this->savedHandoverDays]);
        parent::tearDown();
    }

    /**
     * @param list<string> $old the positions of the holder in the summer semester
     * @param list<string> $new the positions of the holder in the winter semester
     */
    #[DataProvider('days')]
    public function testTheOldAndTheNewHolderBothCountDuringTheHandover(string $now, array $old, array $new): void
    {
        $members = $this->facts(['distributionLists.view'], $now)->members();

        self::assertIsArray($members);
        self::assertEquals([
            new ListMember('dlf-alt', 'Alt '.self::LAST_NAME, null, $old),
            new ListMember('dlf-neu', 'Neu '.self::LAST_NAME, null, $new),
            new ListMember('dlf-ohne', 'Ohne '.self::LAST_NAME, null, []),
        ], array_values(array_filter($members, static fn (ListMember $member): bool => str_ends_with($member->name, self::LAST_NAME))));
    }

    /**
     * @return iterable<string, array{string, list<string>, list<string>}>
     */
    public static function days(): iterable
    {
        yield 'before the handover' => ['2185-08-01 12:00:00', ['dlf-fm'], []];

        yield 'at the end of the term' => ['2185-09-30 12:00:00', ['dlf-fm'], ['dlf-fm', 'dlf-kw']];

        yield 'after the new term started' => ['2185-10-28 12:00:00', ['dlf-fm'], ['dlf-fm', 'dlf-kw']];

        yield 'after the handover' => ['2185-10-30 12:00:00', [], ['dlf-fm', 'dlf-kw']];
    }

    public function testEveryPositionIsGivenWithWhetherItIsArchived(): void
    {
        $positions = $this->facts(['distributionLists.view'])->positions();

        self::assertIsArray($positions);
        self::assertContainsEquals(new ListPosition('dlf-fm', 'Fuchsmajor', false), $positions);
        self::assertContainsEquals(new ListPosition('dlf-archivar', 'Archivar', true), $positions);
    }

    public function testNothingIsLentWithoutSeeingTheLists(): void
    {
        $facts = $this->facts(['members.view', 'semesters.view']);

        self::assertSame(MembersFailure::Denied, $facts->members());
        self::assertSame(PositionsFailure::Denied, $facts->positions());
    }

    public function testOneMemberIsReadForTheOwnProfileAndForWhoManagesThem(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("UPDATE members_member SET left_at = '2180-01-01' WHERE id = 'dlf-ohne'");
        $alt = new ListMember('dlf-alt', 'Alt '.self::LAST_NAME, null, ['dlf-fm']);

        $own = $this->facts(['distributionLists.own.view'], groups: ['members.member:dlf-alt']);
        self::assertEquals($alt, $own->member('dlf-alt'));
        self::assertSame(MemberFailure::Denied, $own->member('dlf-neu'), 'What everyone holds lends nothing about others.');
        self::assertSame(MemberFailure::UnknownMember, $own->member('dlf-ohne'), 'Who left answers like a missing member (ADR 039).');

        $manager = $this->facts(['distributionLists.members.manage']);
        self::assertEquals(new ListMember('dlf-neu', 'Neu '.self::LAST_NAME, null, []), $manager->member('dlf-neu'));
        self::assertSame(MemberFailure::UnknownMember, $manager->member('dlf-gibtesnicht'));
        self::assertSame(MemberFailure::Former, $this->facts(['distributionLists.members.manage', 'members.view'])->member('dlf-ohne'));
    }

    /**
     * @param list<string> $permissions
     * @param list<string> $groups
     */
    private function facts(array $permissions, string $now = '2185-08-01 12:00:00', array $groups = []): MembersDistributionListFacts
    {
        $clock = new FrozenClock(new \DateTimeImmutable($now, new \DateTimeZone('UTC')));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-dlf'), $permissions, $groups));
        $members = new MembersFacade($this->persistence, $clock, $security, new NullLogger());

        return new MembersDistributionListFacts($members, new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory($members), $clock), $security, $clock);
    }

    private function removeTestRows(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id LIKE 'dlf-%'");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id LIKE 'dlf-%'");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE id LIKE 'dlf-%'");
        $connection->executeStatement('DELETE FROM members_member WHERE last_name = ?', [self::LAST_NAME]);
    }
}
