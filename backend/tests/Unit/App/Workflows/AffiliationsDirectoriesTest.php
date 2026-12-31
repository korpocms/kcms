<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\MembersAffiliationsDirectory;
use Kcms\App\Workflows\OrganizationsAffiliationsDirectory;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Affiliations\Domain\Extensions\MembersFailure;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationsFailure;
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
 * The directories of the Affiliations feature without a database: which
 * permission lends which. What they return is checked in the integration
 * test AffiliationsApiTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class AffiliationsDirectoriesTest extends TestCase
{
    public function testSeeingTheOwnMembershipsLendsReadingTheOrganizations(): void
    {
        $denials = new RecordingLogger();
        $security = self::security(['affiliations.own.view'], $denials);

        self::assertSame(OrganizationsFailure::Failed, self::organizations($security)->organizations(), 'The database cannot be reached.');
        self::assertSame(['Permissions delegated'], array_column($denials->records, 'message'), 'No permission was denied.');
        self::assertSame(['affiliations.own.view'], $security->principal()->permissionNames, 'The loan ends with the call.');
    }

    public function testNothingIsLentWithoutIt(): void
    {
        $denials = new RecordingLogger();
        $security = self::security([], $denials);

        self::assertSame(OrganizationsFailure::Failed, self::organizations($security)->organizations());
        self::assertSame(['Permission denied'], array_column($denials->records, 'message'));
    }

    public function testNothingIsLentToTellWhetherAMemberIsVisible(): void
    {
        $denials = new RecordingLogger();
        $security = self::security(['affiliations.all.view', 'affiliations.own.view'], $denials);
        $members = self::members($security);

        self::assertSame(IsVisibleFailure::Failed, $members->isVisible('m-1'), 'The database cannot be reached.');
        self::assertNotContains('Permissions delegated', array_column($denials->records, 'message'));
    }

    public function testSeeingEveryMembershipLendsReadingTheNames(): void
    {
        $denials = new RecordingLogger();
        $security = self::security(['affiliations.all.view'], $denials);

        self::assertSame(MembersFailure::Failed, self::members($security)->members(), 'The database cannot be reached.');
        self::assertSame(['Permissions delegated'], array_column($denials->records, 'message'), 'No permission was denied.');
        self::assertSame(['affiliations.all.view'], $security->principal()->permissionNames, 'The loan ends with the call.');
    }

    public function testSeeingTheOwnMembershipsLendsNoNames(): void
    {
        $denials = new RecordingLogger();
        $security = self::security(['affiliations.own.view', 'members.view'], $denials);

        self::assertSame(MembersFailure::Failed, self::members($security)->members());
        self::assertSame(['Permission denied'], array_column($denials->records, 'message'));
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

    private static function members(Security $security): MembersAffiliationsDirectory
    {
        return new MembersAffiliationsDirectory(new MembersFacade(self::persistence(), new FrozenClock(), $security, new NullLogger()), $security);
    }

    private static function organizations(Security $security): OrganizationsAffiliationsDirectory
    {
        return new OrganizationsAffiliationsDirectory(new OrganizationsFacade(self::persistence(), new FrozenClock(), $security, new NullLogger(), new StubReferences()), $security);
    }

    private static function persistence(): Persistence
    {
        return new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
    }
}
