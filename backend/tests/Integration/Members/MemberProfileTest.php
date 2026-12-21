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
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersFailed;
use Kcms\Features\Members\Domain\PublicApi\MembersProblem;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * The profile page's frame and its KV section against the database
 * (ADR 036): who sees which profile, and who may edit it. The test
 * removes the rows it creates.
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
        $this->status = $members->saveStatus(null, 'Profilstatus', true)->id;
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

        self::assertSame([$this->own, 'Karl Profil', 'Profilstatus', true, true], [$profile->id, $profile->name, $profile->status, $profile->isOwn, $profile->canEdit]);
        $this->expectException(AuthorizationFailed::class);
        $members->profile($this->other);
    }

    public function testOthersSeeAProfileReadOnlyUnlessTheyManageMembers(): void
    {
        self::assertFalse($this->members($this->caller(['members.view']))->profile($this->other)->canEdit);
        self::assertTrue($this->members($this->caller(['members.manage', 'members.view']))->profile($this->other)->canEdit);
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

    private function members(Security $security): MembersFacade
    {
        return new MembersFacade($this->persistence, new SystemClock(), $security);
    }
}
