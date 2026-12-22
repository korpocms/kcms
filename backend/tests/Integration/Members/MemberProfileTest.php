<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Members\Domain\PublicApi\DirectoryPerson;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Domain\PublicApi\MembersProblem;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * The profile page's frame, its KV section, and the directory against
 * the database (ADR 036, PRD 005): who sees which profile and person,
 * and who may edit them. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class MemberProfileTest extends DatabaseTestCase
{
    private string $own = '';

    private string $other = '';

    private string $status = '';

    protected function setUp(): void
    {
        parent::setUp();
        new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths()));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-admin'), ['members.manage', 'members.statusChanges.manage']));
        $members = $this->members($security);
        $this->own = $members->saveMember(null, 'Karl', 'Profil')->id;
        $this->other = $members->saveMember(null, 'Kurt', 'Profil')->id;
        $this->status = $members->saveStatus(null, 'Profilstatus')->id;
        $members->addStatusChange($this->own, $this->status, '2020-01-01');
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM kartellverband_member WHERE member_ref IN (?, ?)', [$this->own, $this->other]);
        $connection->executeStatement('DELETE FROM members_member_status WHERE member_id = ?', [$this->own]);
        $connection->executeStatement('DELETE FROM members_member WHERE id IN (?, ?)', [$this->own, $this->other]);
        $connection->executeStatement('DELETE FROM members_status WHERE id = ?', [$this->status]);
        parent::tearDown();
    }

    public function testTheOwnProfileNeedsNoPermission(): void
    {
        $members = $this->members($this->caller([]));

        $profile = $members->profile(null);

        self::assertSame([$this->own, 'Karl Profil', 'Profilstatus', true], [$profile->id, $profile->name, $profile->status, $profile->isOwn]);
    }

    public function testOthersNeedASession(): void
    {
        self::assertFalse($this->members($this->caller([]))->profile($this->other)->isOwn);
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());
        $this->expectException(AuthorizationFailed::class);
        $this->members($visitor)->profile($this->other);
    }

    public function testThoseWhoLeftOrDiedAreUnknownWithoutViewingMembers(): void
    {
        $this->members($this->admin())->saveDates($this->other, '2021-05-01', null);

        self::assertFalse($this->members($this->caller(['members.view']))->profile($this->other)->isOwn);

        try {
            $this->members($this->caller([]))->profile($this->other);
            self::fail('The profile was shown.');
        } catch (MembersFailed $failed) {
            self::assertSame(MembersProblem::UnknownMember, $failed->problem);
        }
    }

    public function testTheDirectoryShowsThoseWhoLeftOrDiedOnlyToThoseWhoViewMembers(): void
    {
        $this->members($this->admin())->saveDates($this->other, null, '2022-02-02');

        $everyone = $this->members($this->caller([]))->directory();
        $viewer = $this->members($this->caller(['members.view']))->directory();

        self::assertContains($this->own, array_map(static fn (DirectoryPerson $person): string => $person->id, $everyone->people));
        self::assertNotContains($this->other, array_map(static fn (DirectoryPerson $person): string => $person->id, $everyone->people));
        self::assertFalse($everyone->includesFormer);
        self::assertContains($this->other, array_map(static fn (DirectoryPerson $person): string => $person->id, $viewer->people));
        self::assertTrue($viewer->includesFormer);
        foreach ($viewer->people as $person) {
            if ($person->id === $this->own) {
                self::assertSame(['2020-01-01', null, null], [$person->joinedOn, $person->leftAt, $person->diedAt]);
            }
            if ($person->id === $this->other) {
                self::assertSame('2022-02-02', $person->diedAt);
            }
        }
    }

    public function testAMemberWhoLeftNoLongerHasTheirStatusGroup(): void
    {
        $this->persistence->connection()->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', ['u-profile-test', $this->own]);
        $members = $this->members($this->admin());
        self::assertSame($this->status, $members->accountMember('u-profile-test')?->status?->id);

        $members->saveDates($this->own, '2021-05-01', null);

        self::assertNull($members->accountMember('u-profile-test')->status);
    }

    public function testAnAccountWithoutMemberHasNoOwnProfile(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), []));

        try {
            $this->members($security)->profile(null);
            self::fail('A profile was found.');
        } catch (MembersFailed $failed) {
            self::assertSame(MembersProblem::NoOwnMember, $failed->problem);
        }
    }

    public function testTheKvSectionTellsWhetherTheCallerMayEditIt(): void
    {
        $viewer = new KartellverbandFacade($this->persistence, $this->caller(['kartellverband.own.view']));
        $editor = new KartellverbandFacade($this->persistence, $this->caller(['kartellverband.own.manage', 'kartellverband.own.view']));

        self::assertFalse($viewer->profile($this->own)->canEdit);
        self::assertTrue($editor->profile($this->own)->canEdit);
        $this->expectException(AuthorizationFailed::class);
        $editor->profile($this->other);
    }

    /**
     * A caller whose account is linked to the own member.
     *
     * @param list<string> $permissions
     */
    private function caller(array $permissions): Security
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), $permissions, [MembersFacade::OWN_MEMBER_GROUP.$this->own]));

        return $security;
    }

    private function admin(): Security
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-admin'), ['members.manage']));

        return $security;
    }

    private function members(Security $security): MembersFacade
    {
        return new MembersFacade($this->persistence, new SystemClock(), $security);
    }
}
