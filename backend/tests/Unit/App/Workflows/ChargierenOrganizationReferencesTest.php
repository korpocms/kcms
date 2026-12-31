<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\ChargierenOrganizationReferences;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Chargieren\Fakes\StubDirectories;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Asking the Chargieren feature about a host without a database: which
 * permission lends which, and that no answer is a failure. The answers
 * are checked in the integration test ChargierenApiTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class ChargierenOrganizationReferencesTest extends TestCase
{
    public function testManagingTheRegisterLendsTheQuestion(): void
    {
        $log = new RecordingLogger();
        $security = self::security(['organizations.manage'], $log);

        self::assertSame(RefersToFailure::Failed, self::references($security)->refersTo('o-1'), 'The database cannot be reached.');
        self::assertSame(['Permissions delegated'], array_column($log->records, 'message'), 'No permission was denied.');
        self::assertSame(['organizations.manage'], $security->principal()->permissionNames, 'The loan ends with the call.');
    }

    public function testNothingIsLentWithoutIt(): void
    {
        $log = new RecordingLogger();

        self::assertSame(RefersToFailure::Failed, self::references(self::security(['organizations.view'], $log))->refersTo('o-1'));
        self::assertSame(['Permission denied'], array_column($log->records, 'message'));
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

    private static function references(Security $security): ChargierenOrganizationReferences
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $directories = new StubDirectories();

        return new ChargierenOrganizationReferences(new ChargierenFacade($persistence, new FrozenClock(), $security, new NullLogger(), $directories, $directories), $security);
    }
}
