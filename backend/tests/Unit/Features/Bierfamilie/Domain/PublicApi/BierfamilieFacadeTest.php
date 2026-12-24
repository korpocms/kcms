<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Bierfamilie\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Bierfamilie\Domain\Extensions\DirectoryMember;
use Kcms\Features\Bierfamilie\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Bierfamilie\Domain\Extensions\MemberDirectory;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersFailure;
use Kcms\Features\Bierfamilie\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieFacade;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ChoicesUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\LinksBetweenUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Bierfamilie\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschDenied;
use Kcms\Features\Bierfamilie\Domain\PublicApi\SetLeibburschRefused;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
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
final class BierfamilieFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(BierfamilieFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(BierfamilieFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([], [])));
    }

    /**
     * @return iterable<string, array{\Closure(BierfamilieFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'profile' => [static fn (BierfamilieFacade $facade): ?bool => ($denied = $facade->profile('m-1')) instanceof ProfileDenied ? $denied->principalIsAnonymous : null];

        yield 'setLeibbursch' => [static fn (BierfamilieFacade $facade): ?bool => ($denied = $facade->setLeibbursch('m-1', 'm-2', '2024-05-01')) instanceof SetLeibburschDenied ? $denied->principalIsAnonymous : null];

        yield 'choices' => [static fn (BierfamilieFacade $facade): ?bool => ($denied = $facade->choices()) instanceof ChoicesDenied ? $denied->principalIsAnonymous : null];

        yield 'linksBetween' => [static fn (BierfamilieFacade $facade): ?bool => ($denied = $facade->linksBetween('2024-04-01', '2024-10-01')) instanceof LinksBetweenDenied ? $denied->principalIsAnonymous : null];

        yield 'forgetMember' => [static fn (BierfamilieFacade $facade): ?bool => ($denied = $facade->forgetMember('m-1')) instanceof ForgetMemberDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $facade = self::facade(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], [new DirectoryMember('m-1', 'Karl'), new DirectoryMember('m-2', 'Kurt')]);

        self::assertSame(ProfileUnavailable::DatabaseFailed, $facade->profile('m-1'));
        self::assertSame(LinksBetweenUnavailable::DatabaseFailed, $facade->linksBetween('2024-04-01', '2024-10-01'));
        self::assertSame(SetLeibburschRefused::DatabaseFailed, $facade->setLeibbursch('m-1', 'm-2', '2024-05-01'));
        self::assertSame(SetLeibburschRefused::MissingSince, $facade->setLeibbursch('m-1', 'm-2', null), 'The input is checked before the database.');
        self::assertSame(SetLeibburschRefused::SelfAsLeibbursch, $facade->setLeibbursch('m-1', 'm-1', '2024-05-01'));
        self::assertSame(SetLeibburschRefused::UnknownMember, $facade->setLeibbursch('m-1', 'm-9', '2024-05-01'));
    }

    public function testAHiddenMemberIsUnknown(): void
    {
        $facade = self::facade(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], [new DirectoryMember('m-2', 'Kurt')]);

        self::assertSame(ProfileRefused::UnknownMember, $facade->profile('m-hidden'));
        self::assertSame(SetLeibburschRefused::UnknownMember, $facade->setLeibbursch('m-hidden', 'm-2', '2024-05-01'));
    }

    public function testTheFailuresOfTheMemberDirectoryAreThoseOfTheFacade(): void
    {
        $facade = self::facade(['bierfamilie.all.manage', 'bierfamilie.all.view', 'bierfamilie.own.manage', 'bierfamilie.own.view'], MembersUnavailable::Failed);

        self::assertSame(ProfileUnavailable::MembersUnavailable, $facade->profile('m-1'));
        self::assertSame(SetLeibburschRefused::MembersUnavailable, $facade->setLeibbursch('m-1', null, null));
        self::assertSame(ChoicesUnavailable::MembersUnavailable, $facade->choices());
    }

    public function testTheOwnPermissionCoversOnlyTheOwnMember(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['bierfamilie.own.manage', 'bierfamilie.own.view'], ['members.member:m-1']));
        $facade = new BierfamilieFacade(self::persistence(), $security, new NullLogger(), self::directory([new DirectoryMember('m-2', 'Kurt')]));

        self::assertInstanceOf(SetLeibburschDenied::class, $facade->setLeibbursch('m-2', 'm-1', '2024-05-01'));
        self::assertInstanceOf(ProfileDenied::class, $facade->profile('m-2'));
        self::assertSame(SetLeibburschRefused::DatabaseFailed, $facade->setLeibbursch('m-1', 'm-2', '2024-05-01'), 'The own member passes the permission check.');
    }

    /**
     * @param list<string>                         $permissions
     * @param list<DirectoryMember>|MembersFailure $members
     */
    private static function facade(array $permissions, array|MembersFailure $members): BierfamilieFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));

        return new BierfamilieFacade(self::persistence(), $security, new NullLogger(), self::directory($members));
    }

    private static function persistence(): Persistence
    {
        return new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
    }

    /**
     * @param list<DirectoryMember>|MembersFailure $members
     */
    private static function directory(array|MembersFailure $members): MemberDirectory
    {
        return new readonly class($members) implements MemberDirectory {
            /**
             * @param list<DirectoryMember>|MembersFailure $members
             */
            public function __construct(private array|MembersFailure $members) {}

            #[\NoDiscard]
            public function members(bool $onlyChoosable = false): array|MembersFailure
            {
                return $this->members;
            }

            #[\NoDiscard]
            public function isVisible(string $memberRef): bool|IsVisibleFailure
            {
                return $this->members instanceof MembersFailure ? IsVisibleFailure::Failed : 'm-hidden' !== $memberRef;
            }
        };
    }
}
