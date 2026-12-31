<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\AffiliationsMemberDeletion;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Affiliations\Fakes\StubDirectories;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Forgetting a deleted member without a database: which permission lends
 * affiliations.all.manage, and what a failure is reported as. The rows it
 * deletes are checked in the integration test MemberDeletionTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class AffiliationsMemberDeletionTest extends TestCase
{
    public function testDeletingMembersLendsTheStep(): void
    {
        self::assertSame(MemberDeletedFailure::Failed, self::memberDeleted(['members.all.manage']), 'The database cannot be reached.');
        self::assertSame(MemberDeletedFailure::Denied, self::memberDeleted(['members.view', 'affiliations.all.manage']), 'Only whoever deletes members does it.');
    }

    /**
     * @param list<string> $permissions
     */
    private static function memberDeleted(array $permissions): ?MemberDeletedFailure
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $directories = new StubDirectories();
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new AffiliationsMemberDeletion(new AffiliationsFacade($persistence, $security, new NullLogger(), $directories, $directories), $security)->memberDeleted('m-1');
    }
}
