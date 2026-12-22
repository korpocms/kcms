<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Notfallkontakte;

use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactInput;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactsProfileView;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactView;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontaktePermission;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsRefused;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The emergency contacts section of a profile against the database
 * (ADR 036): who sees and changes whose contacts, and how saving replaces
 * the list. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class NotfallkontakteProfileTest extends DatabaseTestCase
{
    private const string OWN = '0f0f0f0f-0000-4000-8000-000000000001';

    private const string OTHER = '0f0f0f0f-0000-4000-8000-000000000002';

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeContacts();
    }

    protected function tearDown(): void
    {
        $this->removeContacts();
        parent::tearDown();
    }

    public function testEveryoneKeepsTheirOwnContactsWithTheAlwaysGrantedPermissions(): void
    {
        $own = $this->facade(self::alwaysGranted());

        $saved = $own->saveContacts(self::OWN, [new ContactInput(null, ' Anna Muster ', '0151 1234', 'anna@example.org', 'Mutter')]);

        self::assertInstanceOf(ContactsProfileView::class, $saved);
        self::assertTrue($saved->canEdit);
        self::assertSame([['Anna Muster', '0151 1234', 'anna@example.org', 'Mutter']], self::rows($saved));
        $read = $own->profile(self::OWN);
        self::assertInstanceOf(ContactsProfileView::class, $read);
        self::assertSame(self::rows($saved), self::rows($read));
    }

    public function testOthersNeedTheFeaturePermissions(): void
    {
        $own = $this->facade(self::alwaysGranted());
        self::assertInstanceOf(ProfileDenied::class, $own->profile(self::OTHER));
        self::assertInstanceOf(SaveContactsDenied::class, $own->saveContacts(self::OTHER, []));

        $viewer = $this->facade([...self::alwaysGranted(), 'notfallkontakte.view']);
        $viewed = $viewer->profile(self::OTHER);
        self::assertInstanceOf(ContactsProfileView::class, $viewed);
        self::assertFalse($viewed->canEdit);
        self::assertInstanceOf(SaveContactsDenied::class, $viewer->saveContacts(self::OTHER, []));

        $manager = $this->facade(['notfallkontakte.manage', 'notfallkontakte.view', 'notfallkontakte.own.manage', 'notfallkontakte.own.view']);
        $managed = $manager->saveContacts(self::OTHER, [new ContactInput(null, 'Bernd', null, null, null)]);
        self::assertInstanceOf(ContactsProfileView::class, $managed);
        self::assertTrue($managed->canEdit);
    }

    public function testSavingReplacesTheListInTheGivenOrder(): void
    {
        $facade = $this->facade(self::alwaysGranted());
        $first = $facade->saveContacts(self::OWN, [
            new ContactInput(null, 'Anna', null, null, null),
            new ContactInput(null, 'Bernd', null, null, null),
            new ContactInput(null, 'Clara', null, null, null),
        ]);
        self::assertInstanceOf(ContactsProfileView::class, $first);
        [$anna, , $clara] = $first->contacts;

        $second = $facade->saveContacts(self::OWN, [
            new ContactInput($clara->id, 'Clara', '030 1', null, null),
            new ContactInput(null, 'Dora', null, null, null),
            new ContactInput($anna->id, 'Anna', null, null, null),
        ]);

        self::assertInstanceOf(ContactsProfileView::class, $second);
        self::assertSame(['Clara', 'Dora', 'Anna'], array_map(static fn (ContactView $contact): string => $contact->name, $second->contacts));
        self::assertSame($clara->id, $second->contacts[0]->id);
        self::assertSame($anna->id, $second->contacts[2]->id);
        self::assertSame('030 1', $second->contacts[0]->phone);
        $empty = $facade->saveContacts(self::OWN, []);
        self::assertInstanceOf(ContactsProfileView::class, $empty);
        self::assertSame([], $empty->contacts);
    }

    public function testRefusedContactsLeaveTheListAsItWas(): void
    {
        $facade = $this->facade(self::alwaysGranted());
        $saved = $facade->saveContacts(self::OWN, [new ContactInput(null, 'Anna', null, null, null)]);
        self::assertInstanceOf(ContactsProfileView::class, $saved);
        $other = $this->facade(['notfallkontakte.manage', 'notfallkontakte.view'])->saveContacts(self::OTHER, [new ContactInput(null, 'Fremd', null, null, null)]);
        self::assertInstanceOf(ContactsProfileView::class, $other);

        self::assertSame(SaveContactsRefused::NameMissing, $facade->saveContacts(self::OWN, [new ContactInput(null, ' ', null, null, null)]));
        self::assertSame(SaveContactsRefused::TooLong, $facade->saveContacts(self::OWN, [new ContactInput(null, 'Anna', str_repeat('1', 51), null, null)]));
        self::assertSame(SaveContactsRefused::EmailMalformed, $facade->saveContacts(self::OWN, [new ContactInput(null, 'Anna', null, 'keine-adresse', null)]));
        self::assertSame(SaveContactsRefused::UnknownContact, $facade->saveContacts(self::OWN, [new ContactInput($other->contacts[0]->id, 'Geklaut', null, null, null)]), 'The ID of another member\'s contact is refused.');

        $after = $facade->profile(self::OWN);
        self::assertInstanceOf(ContactsProfileView::class, $after);
        self::assertSame(self::rows($saved), self::rows($after));
    }

    /**
     * @return list<string>
     */
    private static function alwaysGranted(): array
    {
        return array_map(static fn (NotfallkontaktePermission $permission): string => $permission->value, NotfallkontaktePermission::alwaysGranted());
    }

    /**
     * @return list<array{string, ?string, ?string, ?string}>
     */
    private static function rows(ContactsProfileView $profile): array
    {
        return array_map(static fn (ContactView $contact): array => [$contact->name, $contact->phone, $contact->email, $contact->comment], $profile->contacts);
    }

    /**
     * A caller whose account is linked to the own member.
     *
     * @param list<string> $permissions
     */
    private function facade(array $permissions): NotfallkontakteFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions, ['members.member:'.self::OWN]));

        return new NotfallkontakteFacade($this->persistence, $security, new NullLogger());
    }

    private function removeContacts(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM notfallkontakte_contact WHERE member_ref IN (?, ?)', [self::OWN, self::OTHER]);
    }
}
