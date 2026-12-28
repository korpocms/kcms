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
use Kcms\Features\Members\Domain\Extensions\AccountDirectory;
use Kcms\Features\Members\Domain\Extensions\DirectoryAccount;
use Kcms\Features\Members\Domain\PublicApi\AccountMember;
use Kcms\Features\Members\Domain\PublicApi\AddressView;
use Kcms\Features\Members\Domain\PublicApi\Directory;
use Kcms\Features\Members\Domain\PublicApi\DirectoryPerson;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberProfile;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MemberStatusChange;
use Kcms\Features\Members\Domain\PublicApi\PhotoRefused;
use Kcms\Features\Members\Domain\PublicApi\PhotoVariant;
use Kcms\Features\Members\Domain\PublicApi\PhotoView;
use Kcms\Features\Members\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Members\Domain\PublicApi\SavePhotoDenied;
use Kcms\Features\Members\Domain\PublicApi\SavePhotoRefused;
use Kcms\Features\Members\Domain\PublicApi\SaveProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveProfileRefused;
use Kcms\Features\Members\Domain\PublicApi\StatusChangesBetweenDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusHistoryEntry;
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
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage', 'members.statusChanges.manage']));
        $members = $this->members($security);
        $status = $members->saveStatus(null, 'Profilstatus');
        self::assertInstanceOf(StatusView::class, $status);
        $this->status = $status->id;
        $own = $members->saveMember(null, 'Karl', 'Profil', $this->status, '2020-01-01');
        $other = $members->saveMember(null, 'Kurt', 'Profil', $this->status, '2020-01-02');
        self::assertInstanceOf(MemberDetails::class, $own);
        self::assertInstanceOf(MemberDetails::class, $other);
        $this->own = $own->id;
        $this->other = $other->id;
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM kartellverband_member WHERE member_ref IN (?, ?)', [$this->own, $this->other]);
        $connection->executeStatement('DELETE FROM members_member_status WHERE member_id IN (?, ?)', [$this->own, $this->other]);
        $connection->executeStatement('DELETE FROM members_member WHERE id IN (?, ?)', [$this->own, $this->other]);
        $connection->executeStatement('DELETE FROM members_status WHERE id = ? OR display_name = ?', [$this->status, 'Zukunftsstatus']);
        parent::tearDown();
    }

    public function testTheOwnProfileNeedsNoPermission(): void
    {
        $members = $this->members($this->caller([]));

        $profile = $members->profile(null);

        self::assertInstanceOf(MemberProfile::class, $profile);
        self::assertSame([$this->own, 'Karl Profil', 'Profilstatus', true], [$profile->id, $profile->name, $profile->status, $profile->isOwn]);
    }

    public function testTheProfileTellsWhetherTheMembersAccountAdministers(): void
    {
        $accounts = new class implements AccountDirectory {
            public function accounts(): array
            {
                return [new DirectoryAccount('u-1', 'Karl', 'karl@example.org'), new DirectoryAccount('u-2', 'Kurt', 'kurt@example.org')];
            }

            public function needsMember(string $accountId): bool
            {
                return false;
            }

            public function isAdministrator(string $accountId): bool
            {
                return 'u-1' === $accountId;
            }
        };
        $members = new MembersFacade($this->persistence, new SystemClock(), $this->admin(), new NullLogger(), accounts: $accounts);
        self::assertInstanceOf(MemberDetails::class, $members->linkAccount($this->own, 'u-1'));
        self::assertInstanceOf(MemberDetails::class, $members->linkAccount($this->other, 'u-2'));

        $own = $members->profile($this->own);
        $other = $members->profile($this->other);

        self::assertInstanceOf(MemberProfile::class, $own);
        self::assertInstanceOf(MemberProfile::class, $other);
        self::assertTrue($own->isAdministrator);
        self::assertFalse($other->isAdministrator);
    }

    public function testTheProfileShowsTheStatusInEffectToday(): void
    {
        $manager = $this->members($this->caller(['members.all.manage', 'members.statusChanges.manage']));
        $future = $manager->saveStatus(null, 'Zukunftsstatus');
        self::assertInstanceOf(StatusView::class, $future);
        self::assertInstanceOf(MemberDetails::class, $manager->addStatusChange($this->own, $future->id, '2999-01-01'));

        $profile = $this->members($this->caller([]))->profile(null);

        self::assertInstanceOf(MemberProfile::class, $profile);
        self::assertSame('Profilstatus', $profile->status);
        self::assertSame(['Profilstatus', 'Zukunftsstatus'], array_map(static fn (StatusHistoryEntry $entry): string => $entry->statusName, $profile->statusHistory));
    }

    public function testOthersNeedASession(): void
    {
        $profile = $this->members($this->caller([]))->profile($this->other);

        self::assertInstanceOf(MemberProfile::class, $profile);
        self::assertFalse($profile->isOwn);
        self::assertSame(ProfileRefused::UnknownMember, $this->members($this->caller([]))->profile('no-such-member'));
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());
        self::assertInstanceOf(ProfileDenied::class, $this->members($visitor)->profile($this->other));
    }

    public function testThoseWhoLeftOrDiedAreUnknownWithoutViewingMembers(): void
    {
        self::assertInstanceOf(MemberDetails::class, $this->members($this->admin())->saveDates($this->other, '2021-05-01', null));

        $profile = $this->members($this->caller(['members.view']))->profile($this->other);

        self::assertInstanceOf(MemberProfile::class, $profile);
        self::assertFalse($profile->isOwn);
        self::assertSame(ProfileRefused::UnknownMember, $this->members($this->caller([]))->profile($this->other));
    }

    public function testTheDirectoryShowsThoseWhoLeftOrDiedOnlyToThoseWhoViewMembers(): void
    {
        self::assertInstanceOf(MemberDetails::class, $this->members($this->admin())->saveDates($this->other, null, '2022-02-02'));

        $everyone = $this->members($this->caller([]))->directory();
        $viewer = $this->members($this->caller(['members.view']))->directory();

        self::assertInstanceOf(Directory::class, $everyone);
        self::assertInstanceOf(Directory::class, $viewer);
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

    public function testStatusChangesOfARangeHideThoseWhoLeftLikeTheDirectory(): void
    {
        self::assertInstanceOf(MemberDetails::class, $this->members($this->admin())->saveDates($this->other, null, '2022-02-02'));

        self::assertEquals(
            [new MemberStatusChange($this->own, 'Karl Profil', 'Profilstatus', $this->profileStatusRank(), '2020-01-01')],
            $this->members($this->caller([]))->statusChangesBetween('2020-01-01', '2020-02-01'),
        );
        self::assertEquals(
            [new MemberStatusChange($this->other, 'Kurt Profil', 'Profilstatus', $this->profileStatusRank(), '2020-01-02')],
            $this->members($this->caller(['members.view']))->statusChangesBetween('2020-01-02', '2020-01-03'),
        );
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());
        self::assertInstanceOf(StatusChangesBetweenDenied::class, $this->members($visitor)->statusChangesBetween('2020-01-01', '2020-02-01'));
    }

    public function testAMemberWhoLeftNoLongerHasTheirStatusGroup(): void
    {
        $this->persistence->connection()->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', ['u-profile-test', $this->own]);
        $members = $this->members($this->admin());
        $before = $members->accountMember('u-profile-test');
        self::assertInstanceOf(AccountMember::class, $before);
        self::assertSame($this->status, $before->status?->id);

        self::assertInstanceOf(MemberDetails::class, $members->saveDates($this->own, '2021-05-01', null));

        $after = $members->accountMember('u-profile-test');
        self::assertInstanceOf(AccountMember::class, $after);
        self::assertNull($after->status);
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

    public function testTheOwnProfileDataNeedsTheOwnPermission(): void
    {
        $saved = $this->members($this->caller(['members.own.manage']))->saveProfile(
            $this->own,
            ' Kiste ',
            '2003-03-14',
            'Münster',
            'Studiert **Maschinenbau**.',
            'karl@example.org',
            '+49 151 2345678',
            '',
            [new AddressView('Heimatanschrift', null, 'Lindenweg', '12', '59269', 'Beckum', 'Nordrhein-Westfalen', ' Deutschland ', 51.7556, 8.0405)],
        );

        self::assertInstanceOf(MemberProfile::class, $saved);
        self::assertSame(['Kiste', '2003-03-14', null, true], [$saved->nickname, $saved->birthDate, $saved->phone, $saved->canEdit]);
        self::assertSame(['Heimatanschrift', 'Deutschland', 51.7556], [$saved->addresses[0]->label, $saved->addresses[0]->country, $saved->addresses[0]->latitude]);
        self::assertSame([['Profilstatus', '2020-01-01']], array_map(static fn (StatusHistoryEntry $entry): array => [$entry->statusName, $entry->since], $saved->statusHistory));
        self::assertInstanceOf(SaveProfileDenied::class, $this->members($this->caller([]))->saveProfile($this->own, null, null, null, null, null, null, null, []));
        self::assertInstanceOf(SaveProfileDenied::class, $this->members($this->caller(['members.own.manage']))->saveProfile($this->other, null, null, null, null, null, null, null, []));
        self::assertInstanceOf(MemberProfile::class, $this->members($this->admin())->saveProfile($this->other, 'Kurti', null, null, null, null, null, null, []));
    }

    public function testPhotosAreStoredForTheMember(): void
    {
        $root = sys_get_temp_dir().'/kcms-storage-'.bin2hex(random_bytes(4));
        $directory = $root.'/core/members';
        $owner = new MembersFacade($this->persistence, new SystemClock(), $this->caller(['members.own.manage']), new NullLogger(), storageDirectory: $directory);
        $viewer = new MembersFacade($this->persistence, new SystemClock(), $this->caller([]), new NullLogger(), storageDirectory: $directory);
        $stored = sprintf('%s/photos/%s/%s/%s', $directory, substr($this->own, 0, 2), substr($this->own, 2, 2), $this->own);

        $wide = self::png(2, 1);
        $square = self::png(1, 1);

        self::assertSame(PhotoRefused::NoPhoto, $viewer->photo($this->own, PhotoVariant::Original));
        self::assertSame(PhotoRefused::NoPhoto, $viewer->photo($this->own, PhotoVariant::Square));
        self::assertSame(SavePhotoRefused::UnsupportedImage, $owner->savePhoto($this->own, base64_encode('GIF89a'), base64_encode($square)));
        self::assertSame(SavePhotoRefused::UnsupportedImage, $owner->savePhoto($this->own, base64_encode("\x89PNG\r\n\x1A\n".str_repeat("\0", 16)), base64_encode($square)), 'Only the magic bytes of a PNG.');
        self::assertSame(SavePhotoRefused::UnsupportedImage, $owner->savePhoto($this->own, base64_encode(self::png(0, 1)), base64_encode($square)));
        self::assertSame(SavePhotoRefused::TooLarge, $owner->savePhoto($this->own, base64_encode(self::png(4001, 1)), base64_encode($square)));
        self::assertSame(SavePhotoRefused::TooLarge, $owner->savePhoto($this->own, base64_encode("\xFF\xD8\xFF".str_repeat('x', 700_000)), base64_encode($square)));
        self::assertSame(SavePhotoRefused::UnsupportedImage, $owner->savePhoto($this->own, base64_encode($wide), base64_encode('GIF89a')), 'The square must be an image.');
        self::assertSame(SavePhotoRefused::UnsupportedImage, $owner->savePhoto($this->own, base64_encode($wide), base64_encode($wide)), 'The square must be square.');
        self::assertNull($owner->savePhoto($this->own, base64_encode($wide), base64_encode($square)));
        $photo = $viewer->photo($this->own, PhotoVariant::Original);
        self::assertInstanceOf(PhotoView::class, $photo);
        self::assertSame(['image/png', base64_encode($wide)], [$photo->mediaType, $photo->base64]);
        $cut = $viewer->photo($this->own, PhotoVariant::Square);
        self::assertInstanceOf(PhotoView::class, $cut);
        self::assertSame(['image/png', base64_encode($square)], [$cut->mediaType, $cut->base64]);
        self::assertFileExists($stored);
        self::assertTrue(unlink($stored.'-square'));
        $fallback = $viewer->photo($this->own, PhotoVariant::Square);
        self::assertInstanceOf(PhotoView::class, $fallback);
        self::assertSame(base64_encode($wide), $fallback->base64, 'A photo without a square stands in for it.');
        self::assertInstanceOf(SavePhotoDenied::class, $owner->savePhoto($this->other, base64_encode($wide), base64_encode($square)));
        self::assertNull($owner->savePhoto($this->own, base64_encode($wide), base64_encode($square)));
        self::assertNull($owner->removePhoto($this->own));
        self::assertSame(PhotoRefused::NoPhoto, $viewer->photo($this->own, PhotoVariant::Original));
        self::assertFileDoesNotExist($stored);
        self::assertFileDoesNotExist($stored.'-square');

        // A photo kept flat where photos were stored before is still read
        // and gives way to the member's next photo.
        self::assertTrue(mkdir($root.'/members/photos', 0o777, true));
        self::assertNotFalse(file_put_contents($root.'/members/photos/'.$this->own, $wide));
        self::assertNull($owner->savePhoto($this->own, base64_encode($wide), base64_encode($square)));
        self::assertTrue(unlink($stored));
        self::assertNotFalse(file_put_contents($root.'/members/photos/'.$this->own, $wide));
        $legacy = $viewer->photo($this->own, PhotoVariant::Original);
        self::assertInstanceOf(PhotoView::class, $legacy);
        self::assertSame(base64_encode($wide), $legacy->base64);
        self::assertNull($owner->savePhoto($this->own, base64_encode($wide), base64_encode($square)));
        self::assertFileDoesNotExist($root.'/members/photos/'.$this->own);
        self::assertNull($owner->removePhoto($this->own));
    }

    public function testInvalidProfileDataIsRefused(): void
    {
        $members = $this->members($this->admin());
        $address = new AddressView('Heim', null, 'Weg', '1', '12345', 'Ort', null, 'Deutschland', null, null);

        self::assertSame(SaveProfileRefused::InvalidEmail, $members->saveProfile($this->other, null, null, null, null, 'kein-mail', null, null, []));
        self::assertSame(SaveProfileRefused::InvalidPhone, $members->saveProfile($this->other, null, null, null, null, null, 'anrufen', null, []));
        self::assertSame(SaveProfileRefused::InvalidPhone, $members->saveProfile($this->other, null, null, null, null, null, null, '123', []));
        self::assertInstanceOf(MemberProfile::class, $members->saveProfile($this->other, null, null, null, null, 'jörg@mueller.de', '+49 (171) 123-4567', '0221/12 34 56', []));
        self::assertSame(SaveProfileRefused::InvalidBirthDate, $members->saveProfile($this->other, null, '2003-02-30', null, null, null, null, null, []));
        self::assertSame(SaveProfileRefused::TooManyAddresses, $members->saveProfile($this->other, null, null, null, null, null, null, null, [$address, $address, $address, $address, $address]));
        self::assertSame(SaveProfileRefused::InvalidAddress, $members->saveProfile($this->other, null, null, null, null, null, null, null, [new AddressView('Heim', null, 'Weg', '1', '12345', 'Ort', null, ' ', null, null)]));
        self::assertSame(SaveProfileRefused::UnknownMember, $members->saveProfile('missing', null, null, null, null, null, null, null, []));
    }

    /**
     * The header of a PNG image of the size, which is all the server reads.
     */
    private static function png(int $width, int $height): string
    {
        return "\x89PNG\r\n\x1A\n".pack('N', 13).'IHDR'.pack('NN', $width, $height)."\x08\x02\x00\x00\x00".pack('N', 0);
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

    private function admin(): Security
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));

        return $security;
    }

    private function members(Security $security): MembersFacade
    {
        return new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
    }

    /**
     * How many statuses of the development database come before the
     * test's status in the configured order.
     */
    private function profileStatusRank(): int
    {
        $rank = $this->persistence->connection()->fetchOne(
            'SELECT COUNT(*) FROM members_status s JOIN members_status p ON p.id = ? WHERE (s.sort_order, s.display_name, s.id) < (p.sort_order, p.display_name, p.id)',
            [$this->status],
        );
        self::assertIsNumeric($rank);

        return (int) $rank;
    }
}
