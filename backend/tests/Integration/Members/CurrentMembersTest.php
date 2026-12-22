<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\CurrentMember;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The current members with what a mail to them needs (PRD 010) against
 * the database. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class CurrentMembersTest extends DatabaseTestCase
{
    /** @var list<string> */
    private array $ids = [];

    /** @var list<string> */
    private array $statusIds = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ($this->ids as $id) {
            $connection->executeStatement('DELETE FROM members_member_status WHERE member_id = ?', [$id]);
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
        }
        foreach ($this->statusIds as $id) {
            $connection->executeStatement('DELETE FROM members_status WHERE id = ?', [$id]);
        }
        parent::tearDown();
    }

    public function testCurrentMembersCarryTheirStatusAddressAndAccount(): void
    {
        $members = $this->members(array_map(static fn (MembersPermission $permission): string => $permission->value, MembersPermission::cases()));
        $aktiv = $members->saveStatus(null, 'Rundbrief-Aktiv');
        $alter = $members->saveStatus(null, 'Rundbrief-Alter Herr');
        self::assertInstanceOf(StatusView::class, $aktiv);
        self::assertInstanceOf(StatusView::class, $alter);
        $this->statusIds = [$aktiv->id, $alter->id];
        // Every member has a status from the start.
        $anna = $this->member($members, 'Anna', $aktiv->id);
        [$ben, $cara, $dora] = array_map(fn (string $firstName): string => $this->member($members, $firstName, $alter->id), ['Ben', 'Cara', 'Dora']);
        // Today is 2026-12-22: the change next year does not count yet.
        self::assertInstanceOf(MemberDetails::class, $members->addStatusChange($anna, $alter->id, '2027-01-01'));
        self::assertInstanceOf(MemberDetails::class, $members->saveDates($cara, '2026-12-22', null));
        self::assertInstanceOf(MemberDetails::class, $members->saveDates($dora, null, '2026-06-01'));
        $connection = $this->persistence->connection();
        $connection->executeStatement('UPDATE members_member SET email = ?, user_ref = ? WHERE id = ?', ['anna@verein.example', 'u-anna', $anna]);
        $connection->executeStatement('UPDATE members_member SET email = ? WHERE id = ?', ['', $ben]);

        $current = $members->currentMembers();

        self::assertIsList($current);
        self::assertEquals(
            [
                new CurrentMember($anna, 'Anna Rundbrief', $aktiv->id, 'anna@verein.example', 'u-anna'),
                new CurrentMember($ben, 'Ben Rundbrief', $alter->id, null, null),
            ],
            array_values(array_filter($current, fn (CurrentMember $member): bool => in_array($member->id, $this->ids, true))),
            'Cara left today and Dora died, so neither counts.',
        );
        self::assertInstanceOf(CurrentMembersDenied::class, $this->members([])->currentMembers());
    }

    private function member(MembersFacade $members, string $firstName, string $statusId): string
    {
        $member = $members->saveMember(null, $firstName, 'Rundbrief', $statusId, '2025-10-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->ids[] = $member->id;

        return $member->id;
    }

    /**
     * @param list<string> $permissions
     */
    private function members(array $permissions): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), $permissions));
        $clock = new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22 12:00:00');
            }
        };

        return new MembersFacade($this->persistence, $clock, $security, new NullLogger());
    }
}
