<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\App\Workflows;

use Kcms\App\Workflows\DistributionListsMemberDeletion;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\Members\Domain\Extensions\MemberDeletedFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\DistributionLists\Fakes\FakeMemberFacts;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Forgetting a deleted member without a database: which permission lends
 * distributionLists.members.manage, and what a failure is reported as.
 * The rows it deletes are checked in the integration test MemberDeletionTest.
 *
 * @internal
 *
 * @coversNothing
 */
final class DistributionListsMemberDeletionTest extends TestCase
{
    public function testDeletingMembersLendsTheStep(): void
    {
        self::assertSame(MemberDeletedFailure::Failed, self::memberDeleted(['members.all.manage']), 'The database cannot be reached.');
        self::assertSame(MemberDeletedFailure::Denied, self::memberDeleted(['members.view', 'distributionLists.members.manage']), 'Only whoever deletes members does it.');
    }

    /**
     * @param list<string> $permissions
     */
    private static function memberDeleted(array $permissions): ?MemberDeletedFailure
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new DistributionListsMemberDeletion(new DistributionListsFacade($persistence, $security, new NullLogger(), new FakeMemberFacts()), $security)->memberDeleted('m-1');
    }
}
