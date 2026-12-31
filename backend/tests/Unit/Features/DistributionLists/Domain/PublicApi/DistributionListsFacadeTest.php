<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\DistributionLists\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\PublicApi\AddEntryDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\AddEntryRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\DeleteDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\DeleteRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsFacade;
use Kcms\Features\DistributionLists\Domain\PublicApi\DistributionListsPermission;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetStatusDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ForgetStatusUnavailable;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListInput;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListsDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ListsUnavailable;
use Kcms\Features\DistributionLists\Domain\PublicApi\MemberRefsDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\MemberRefsRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\ProfileDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\ProfileRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\RemoveEntryDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\RemoveEntryRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveChoiceDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveChoiceRefused;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveDenied;
use Kcms\Features\DistributionLists\Domain\PublicApi\SaveRefused;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\DistributionLists\Fakes\FakeMemberFacts;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is protected, and each returns
 * its denied failure for a user without the feature's permissions, before
 * it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class DistributionListsFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $protected = [];
        foreach (new \ReflectionClass(DistributionListsFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor()) {
                self::assertSame([], $method->getAttributes(Unprotected::class), $method->getName());
                $protected[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $protected);
    }

    /**
     * @param \Closure(DistributionListsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(DistributionListsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'lists' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->lists()) instanceof ListsDenied ? $denied->principalIsAnonymous : null];

        yield 'list' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->list('l-1')) instanceof ListDenied ? $denied->principalIsAnonymous : null];

        yield 'memberRefs' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->memberRefs('l-1')) instanceof MemberRefsDenied ? $denied->principalIsAnonymous : null];

        yield 'save' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->save(null, self::input('Füchse'))) instanceof SaveDenied ? $denied->principalIsAnonymous : null];

        yield 'delete' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->delete('l-1')) instanceof DeleteDenied ? $denied->principalIsAnonymous : null];

        yield 'addEntry' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->addEntry('l-1', 'm-1')) instanceof AddEntryDenied ? $denied->principalIsAnonymous : null];

        yield 'removeEntry' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->removeEntry('l-1', 'm-1')) instanceof RemoveEntryDenied ? $denied->principalIsAnonymous : null];

        yield 'forgetStatus' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->forgetStatus('s-1')) instanceof ForgetStatusDenied ? $denied->principalIsAnonymous : null];

        yield 'profile' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->profile('m-1')) instanceof ProfileDenied ? $denied->principalIsAnonymous : null];

        yield 'saveChoice' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->saveChoice('m-1', 'l-1', true)) instanceof SaveChoiceDenied ? $denied->principalIsAnonymous : null];

        yield 'forgetMember' => [static fn (DistributionListsFacade $facade): ?bool => ($denied = $facade->forgetMember('m-1')) instanceof ForgetMemberDenied ? $denied->principalIsAnonymous : null];
    }

    public function testSeeingTheListsDoesNotIncludeChangingThem(): void
    {
        $viewer = self::facade([DistributionListsPermission::View->value]);

        self::assertSame(ListsUnavailable::DatabaseFailed, $viewer->lists(), 'The permission check passed.');
        self::assertSame(ListRefused::DatabaseFailed, $viewer->list('l-1'));
        self::assertSame(MemberRefsRefused::DatabaseFailed, $viewer->memberRefs('l-1'));
        self::assertInstanceOf(SaveDenied::class, $viewer->save(null, self::input('Füchse')));
        self::assertInstanceOf(DeleteDenied::class, $viewer->delete('l-1'));
        self::assertInstanceOf(ForgetStatusDenied::class, $viewer->forgetStatus('s-1'));
    }

    public function testTheOwnMemberNeedsTheOwnPermissions(): void
    {
        $viewer = self::facade(['distributionLists.own.view'], 'm-1');
        self::assertSame(ProfileRefused::DatabaseFailed, $viewer->profile('m-1'), 'The permission check passed.');
        self::assertInstanceOf(ProfileDenied::class, $viewer->profile('m-2'));
        self::assertInstanceOf(SaveChoiceDenied::class, $viewer->saveChoice('m-1', 'l-1', true), 'Seeing the own lists does not include choosing.');

        $chooser = self::facade(['distributionLists.own.manage', 'distributionLists.own.view'], 'm-1');
        self::assertSame(SaveChoiceRefused::DatabaseFailed, $chooser->saveChoice('m-1', 'l-1', true));
        self::assertInstanceOf(SaveChoiceDenied::class, $chooser->saveChoice('m-2', 'l-1', true));
        self::assertInstanceOf(ForgetMemberDenied::class, $chooser->forgetMember('m-1'));
    }

    public function testTheMembersOfOthersNeedManagingThem(): void
    {
        $viewer = self::facade(['distributionLists.view', 'distributionLists.manage', 'distributionLists.own.view'], 'm-1');
        self::assertInstanceOf(ProfileDenied::class, $viewer->profile('m-2'), 'Setting the lists up shows nobody\'s profile section.');

        $manager = self::facade(['distributionLists.members.manage', 'distributionLists.view', 'distributionLists.own.manage'], 'm-1');
        self::assertSame(ProfileRefused::DatabaseFailed, $manager->profile('m-2'));
        self::assertInstanceOf(SaveChoiceDenied::class, $manager->saveChoice('m-2', 'l-1', true), 'Nobody chooses for others.');
        self::assertSame(ForgetMemberUnavailable::DatabaseFailed, $manager->forgetMember('m-2'));
    }

    public function testAddingByHandAndSettingTheListsUpAreSeparate(): void
    {
        $members = self::facade(['distributionLists.members.manage', 'distributionLists.view']);
        self::assertSame(AddEntryRefused::DatabaseFailed, $members->addEntry('l-1', 'm-1'), 'The permission check passed.');
        self::assertSame(RemoveEntryRefused::DatabaseFailed, $members->removeEntry('l-1', 'm-1'));
        self::assertInstanceOf(SaveDenied::class, $members->save(null, self::input('Füchse')));
        self::assertInstanceOf(DeleteDenied::class, $members->delete('l-1'));

        $lists = self::facade(['distributionLists.manage', 'distributionLists.view']);
        self::assertInstanceOf(AddEntryDenied::class, $lists->addEntry('l-1', 'm-1'));
        self::assertInstanceOf(RemoveEntryDenied::class, $lists->removeEntry('l-1', 'm-1'));
    }

    public function testAVisitorIsDeniedAsAnonymous(): void
    {
        $visitor = self::facadeFor(Principal::anonymous(['distributionLists.own.view']));

        $profile = $visitor->profile('m-1');
        self::assertInstanceOf(ProfileDenied::class, $profile);
        self::assertTrue($profile->principalIsAnonymous);
        $choice = $visitor->saveChoice('m-1', 'l-1', true);
        self::assertInstanceOf(SaveChoiceDenied::class, $choice);
        self::assertTrue($choice->principalIsAnonymous);
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $manager = self::facade([DistributionListsPermission::Manage->value]);

        self::assertSame(SaveRefused::DatabaseFailed, $manager->save(null, self::input('Füchse')));
        self::assertSame(SaveRefused::NameEmpty, $manager->save(null, self::input(' ')), 'The name is checked before the database.');
        self::assertSame(DeleteRefused::DatabaseFailed, $manager->delete('l-1'));
        self::assertSame(ForgetStatusUnavailable::DatabaseFailed, $manager->forgetStatus('s-1'));
    }

    public function testThePermissionsIncludeWhatThePrdSays(): void
    {
        self::assertSame([DistributionListsPermission::View], DistributionListsPermission::Manage->implies());
        self::assertSame([DistributionListsPermission::View], DistributionListsPermission::MembersManage->implies());
        self::assertSame([DistributionListsPermission::OwnView], DistributionListsPermission::OwnManage->implies());
        self::assertSame([DistributionListsPermission::OwnView], DistributionListsPermission::alwaysGranted());
    }

    private static function input(string $name): ListInput
    {
        return new ListInput($name, null, false, [], []);
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions, ?string $ownMember = null): DistributionListsFacade
    {
        return self::facadeFor(Principal::user(TestUserReference::of('u-1'), $permissions, null === $ownMember ? [] : ['members.member:'.$ownMember]));
    }

    private static function facadeFor(Principal $principal): DistributionListsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new DistributionListsFacade($persistence, $security, new NullLogger(), new FakeMemberFacts([new ListMember('m-1', 'Fritz', null, []), new ListMember('m-2', 'Bernd', null, [])]));
    }
}
