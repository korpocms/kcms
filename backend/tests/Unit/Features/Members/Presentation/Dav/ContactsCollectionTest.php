<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Presentation\Dav;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Dav\ContactsCollection;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The address book of contacts sync (ADR 046) without a database: for a
 * principal without the permission and when the database is unreachable.
 * The integration test ContactsSyncTest covers the one with contacts.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContactsCollectionTest extends TestCase
{
    public function testWithoutThePermissionTheAddressBookIsEmpty(): void
    {
        self::assertSame([], self::collection([])->items());
    }

    public function testAFailureIsNeverAnEmptyAddressBook(): void
    {
        self::assertSame(DavCollectionUnavailable::ReadFailed, self::collection(['members.contacts.sync'])->items());
    }

    public function testTheAddressBookCarriesTheNameOfTheAssociation(): void
    {
        self::assertSame('K.St.V. Beispiel', self::collection([], 'K.St.V. Beispiel')->displayName());
        self::assertSame('Mitglieder', self::collection([])->displayName());
    }

    /**
     * @param list<string> $permissions
     */
    private static function collection(array $permissions, ?string $associationName = null): ContactsCollection
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new ContactsCollection(new MembersFacade($persistence, new SystemClock(), $security, new NullLogger()), $associationName);
    }
}
