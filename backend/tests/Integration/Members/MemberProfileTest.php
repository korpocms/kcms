<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvProfileView;
use Kcms\Features\Kartellverband\Domain\PublicApi\ProfileDenied as KvProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberProfile;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Members\Domain\PublicApi\StatusView;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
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
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.manage', 'members.statusChanges.manage']));
        $members = $this->members($security);
        $own = $members->saveMember(null, 'Karl', 'Profil');
        $other = $members->saveMember(null, 'Kurt', 'Profil');
        $status = $members->saveStatus(null, 'Profilstatus', true);
        self::assertInstanceOf(MemberDetails::class, $own);
        self::assertInstanceOf(MemberDetails::class, $other);
        self::assertInstanceOf(StatusView::class, $status);
        $this->own = $own->id;
        $this->other = $other->id;
        $this->status = $status->id;
        self::assertInstanceOf(MemberDetails::class, $members->addStatusChange($this->own, $this->status, '2020-01-01'));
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

        self::assertInstanceOf(MemberProfile::class, $profile);
        self::assertSame([$this->own, 'Karl Profil', 'Profilstatus', true], [$profile->id, $profile->name, $profile->status, $profile->isOwn]);
        self::assertInstanceOf(ProfileDenied::class, $members->profile($this->other));
    }

    public function testOthersNeedToViewMembers(): void
    {
        $profile = $this->members($this->caller(['members.view']))->profile($this->other);

        self::assertInstanceOf(MemberProfile::class, $profile);
        self::assertFalse($profile->isOwn);
        self::assertSame(ProfileRefused::UnknownMember, $this->members($this->caller(['members.view']))->profile('no-such-member'));
    }

    public function testAnAccountWithoutMemberHasNoOwnProfile(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));

        self::assertSame(ProfileRefused::NoOwnMember, $this->members($security)->profile(null));
    }

    public function testTheKvSectionTellsWhetherTheCallerMayEditIt(): void
    {
        $viewer = new KartellverbandFacade($this->persistence, $this->caller(['kartellverband.own.view']), new NullLogger());
        $editor = new KartellverbandFacade($this->persistence, $this->caller(['kartellverband.own.manage', 'kartellverband.own.view']), new NullLogger());

        $viewed = $viewer->profile($this->own);
        $edited = $editor->profile($this->own);
        self::assertInstanceOf(KvProfileView::class, $viewed);
        self::assertInstanceOf(KvProfileView::class, $edited);
        self::assertFalse($viewed->canEdit);
        self::assertTrue($edited->canEdit);
        self::assertInstanceOf(KvProfileDenied::class, $editor->profile($this->other));
    }

    /**
     * A caller whose account is linked to the own member.
     *
     * @param list<string> $permissions
     */
    private function caller(array $permissions): Security
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions, [MembersFacade::OWN_MEMBER_GROUP.$this->own]));

        return $security;
    }

    private function members(Security $security): MembersFacade
    {
        return new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
    }
}
