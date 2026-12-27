<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\Extensions\ContactRelation;
use Kcms\Features\Members\Domain\Extensions\ContactRelations;
use Kcms\Features\Members\Domain\Extensions\ContactRelationsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\AddressView;
use Kcms\Features\Members\Domain\PublicApi\ContactsDenied;
use Kcms\Features\Members\Domain\PublicApi\ContactsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\ContactView;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberProfile;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\RelatedNameView;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The contacts of the current members for address books against the
 * database. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContactsTest extends DatabaseTestCase
{
    /** @var list<string> */
    private array $ids = [];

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
        parent::tearDown();
    }

    public function testContactsCarryNamesContactDataAndAllAddresses(): void
    {
        $addresses = [
            new AddressView('Heimatanschrift', 'Hinterhaus', 'Lange Straße', '1a', '48143', 'Münster', 'Nordrhein-Westfalen', 'Deutschland', 51.96, 7.62),
            new AddressView('Semesteranschrift', null, 'Kurze Gasse', '2', '53111', 'Bonn', null, 'Deutschland', null, null),
            new AddressView('Postadresse', null, 'Postfach', null, '1010', 'Wien', null, 'AT', null, null),
            new AddressView('Zweitwohnsitz', null, 'Am See', '4', '6900', 'Bregenz', 'Vorarlberg', 'AT', null, null),
        ];
        // Created out of order: the contacts are sorted by name.
        $zoe = $this->member('Zoe');
        $anna = $this->member('Anna');
        self::assertInstanceOf(MemberProfile::class, $this->manager()->saveProfile($anna, 'Änni', '1990-01-01', null, null, 'anna@verein.example', '+49 170 1234567', '0251 12345', $addresses));

        self::assertEquals(
            [
                new ContactView($anna, 'Anna', 'Kontakt', 'anna@verein.example', '+49 170 1234567', '0251 12345', 'Änni', 'Teststatus', $addresses, null),
                new ContactView($zoe, 'Zoe', 'Kontakt', null, null, null, null, 'Teststatus', [], null),
            ],
            $this->contacts(['members.contacts.sync']),
            'Zoe has no contact data, but is a contact too.',
        );
    }

    public function testEmptyTextsAreNoContactData(): void
    {
        $anna = $this->member('Anna');
        $this->persistence->connection()->executeStatement("UPDATE members_member SET email = '', mobile = '', phone = '', nickname = '' WHERE id = ?", [$anna]);

        self::assertEquals([new ContactView($anna, 'Anna', 'Kontakt', null, null, null, null, 'Teststatus', [], null)], $this->contacts(['members.contacts.sync']));
    }

    public function testThoseWhoLeftOrDiedAreNoContactsForAnyone(): void
    {
        [$anna, $ben, $cara, $dora] = array_map($this->member(...), ['Anna', 'Ben', 'Cara', 'Dora']);
        // Today is 2026-12-22: Anna leaves tomorrow, Ben left today.
        self::assertInstanceOf(MemberDetails::class, $this->manager()->saveDates($anna, '2026-12-23', null));
        self::assertInstanceOf(MemberDetails::class, $this->manager()->saveDates($ben, '2026-12-22', null));
        self::assertInstanceOf(MemberDetails::class, $this->manager()->saveDates($cara, null, '2026-12-22'));
        self::assertInstanceOf(MemberDetails::class, $this->manager()->saveDates($dora, '2025-01-01', '2026-06-01'));

        foreach ([['members.contacts.sync'], ['members.contacts.sync', 'members.view']] as $permissions) {
            self::assertSame([$anna], array_map(static fn (ContactView $contact): string => $contact->id, $this->contacts($permissions)));
        }
    }

    public function testARelationNamesAnotherContactByItsFullName(): void
    {
        [$anna, $ben] = array_map($this->member(...), ['Anna', 'Ben']);
        $relations = self::relations([
            new ContactRelation($anna, 'Leibbursch', $ben),
            new ContactRelation($ben, 'Leibbursch', 'm-unknown'),
            new ContactRelation('m-unknown', 'Leibfux', $ben),
        ]);

        $contacts = $this->members(['members.contacts.sync'], $relations)->contacts();
        self::assertIsList($contacts);
        $related = [];
        foreach ($contacts as $contact) {
            $related[$contact->id] = $contact->related;
        }

        self::assertEquals([new RelatedNameView('Leibbursch', 'Ben Kontakt')], $related[$anna]);
        self::assertSame([], $related[$ben], 'A member who is no contact is not named.');
    }

    public function testUnreadableRelationsFailTheContacts(): void
    {
        $this->member('Anna');

        self::assertSame(ContactsUnavailable::RelationsUnavailable, $this->members(['members.contacts.sync'], self::relations(ContactRelationsUnavailable::Failed))->contacts());
    }

    public function testViewingMembersIsNotEnough(): void
    {
        $this->member('Anna');

        self::assertInstanceOf(ContactsDenied::class, $this->members(['members.view'])->contacts());
    }

    /**
     * @param list<string> $permissions
     *
     * @return list<ContactView> only the members of this test
     */
    private function contacts(array $permissions): array
    {
        $contacts = $this->members($permissions)->contacts();
        self::assertIsList($contacts);

        return array_values(array_filter($contacts, fn (ContactView $contact): bool => in_array($contact->id, $this->ids, true)));
    }

    private function member(string $firstName): string
    {
        $member = $this->manager()->saveMember(null, $firstName, 'Kontakt', $this->testStatus(), '2025-10-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->ids[] = $member->id;

        return $member->id;
    }

    private function manager(): MembersFacade
    {
        return $this->members(['members.view', 'members.all.manage']);
    }

    /**
     * @param ContactRelationsUnavailable|list<ContactRelation> $relations
     */
    private static function relations(array|ContactRelationsUnavailable $relations): ContactRelations
    {
        return new readonly class($relations) implements ContactRelations {
            /** @param ContactRelationsUnavailable|list<ContactRelation> $relations */
            public function __construct(private array|ContactRelationsUnavailable $relations) {}

            public function relations(): array|ContactRelationsUnavailable
            {
                return $this->relations;
            }
        };
    }

    /**
     * @param list<string> $permissions
     */
    private function members(array $permissions, ?ContactRelations $relations = null): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), $permissions));
        $clock = new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22 12:00:00');
            }
        };

        return new MembersFacade($this->persistence, $clock, $security, new NullLogger(), contactRelations: $relations);
    }
}
