<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\MembersChargierenDirectory;
use Kcms\App\Workflows\OrganizationsHostDirectory;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\Extensions\HostsFailure;
use Kcms\Features\Chargieren\Domain\Extensions\NamesFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The directories of the Chargieren feature without a database: which
 * permission lends which. The names they return are checked in the
 * integration test ChargierenApiTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class ChargierenDirectoriesTest extends TestCase
{
    public function testSeeingChargiertermineLendsReadingTheNames(): void
    {
        $denials = new RecordingLogger();
        $security = self::security(['chargieren.view'], $denials);

        self::assertSame(NamesFailure::Failed, self::members($security)->names(), 'The database cannot be reached.');
        self::assertSame(HostsFailure::Failed, self::hosts($security)->hosts());
        self::assertSame(['Permissions delegated', 'Permissions delegated'], array_column($denials->records, 'message'), 'No permission was denied.');
        self::assertSame(['chargieren.view'], $security->principal()->permissionNames, 'The loan ends with the call.');
    }

    public function testNothingIsLentWithoutIt(): void
    {
        $denials = new RecordingLogger();
        $security = self::security([], $denials);

        self::assertSame(NamesFailure::Failed, self::members($security)->names());
        self::assertSame(HostsFailure::Failed, self::hosts($security)->hosts());
        self::assertSame(['Permission denied', 'Permission denied'], array_column($denials->records, 'message'));
    }

    /**
     * @param list<string> $permissions
     */
    private static function security(array $permissions, RecordingLogger $logger): Security
    {
        $security = new Security($logger);
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));

        return $security;
    }

    private static function members(Security $security): MembersChargierenDirectory
    {
        return new MembersChargierenDirectory(new MembersFacade(self::persistence(), new FrozenClock(), $security, new NullLogger()), $security);
    }

    private static function hosts(Security $security): OrganizationsHostDirectory
    {
        return new OrganizationsHostDirectory(new OrganizationsFacade(self::persistence(), new FrozenClock(), $security, new NullLogger(), new StubReferences()), $security);
    }

    private static function persistence(): Persistence
    {
        return new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
    }
}
