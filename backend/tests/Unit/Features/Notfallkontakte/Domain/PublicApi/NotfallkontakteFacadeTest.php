<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Notfallkontakte\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Notfallkontakte\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Notfallkontakte\Domain\Extensions\MemberDirectory;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ContactInput;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontakteFacade;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\NotfallkontaktePermission;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileRefused;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsDenied;
use Kcms\Features\Notfallkontakte\Domain\PublicApi\SaveContactsRefused;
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
final class NotfallkontakteFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(NotfallkontakteFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(NotfallkontakteFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(NotfallkontakteFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'profile' => [static fn (NotfallkontakteFacade $facade): ?bool => ($denied = $facade->profile('m-1')) instanceof ProfileDenied ? $denied->principalIsAnonymous : null];

        yield 'saveContacts' => [static fn (NotfallkontakteFacade $facade): ?bool => ($denied = $facade->saveContacts('m-1', [])) instanceof SaveContactsDenied ? $denied->principalIsAnonymous : null];

        yield 'forgetMember' => [static fn (NotfallkontakteFacade $facade): ?bool => ($denied = $facade->forgetMember('m-1')) instanceof ForgetMemberDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $facade = self::facade([NotfallkontaktePermission::AllView->value, NotfallkontaktePermission::AllManage->value]);

        self::assertSame(ProfileUnavailable::DatabaseFailed, $facade->profile('m-1'));
        self::assertSame(SaveContactsRefused::DatabaseFailed, $facade->saveContacts('m-1', [new ContactInput(null, 'Anna', null, null, null)]));
        self::assertSame(SaveContactsRefused::TooManyContacts, $facade->saveContacts('m-1', array_fill(0, 21, new ContactInput(null, 'Anna', null, null, null))), 'The count is checked before the database.');
    }

    public function testAHiddenMemberIsUnknown(): void
    {
        $facade = self::facade([NotfallkontaktePermission::AllView->value, NotfallkontaktePermission::AllManage->value]);

        self::assertSame(ProfileRefused::UnknownMember, $facade->profile('m-hidden'));
        self::assertSame(ProfileUnavailable::MembersUnavailable, $facade->profile('m-broken'));
        self::assertSame(SaveContactsRefused::UnknownMember, $facade->saveContacts('m-hidden', []));
        self::assertSame(SaveContactsRefused::MembersUnavailable, $facade->saveContacts('m-broken', []));
    }

    public function testTheOwnPermissionCoversOnlyTheOwnMember(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['notfallkontakte.own.manage', 'notfallkontakte.own.view'], ['members.member:m-1']));
        $facade = new NotfallkontakteFacade(self::persistence(), $security, new NullLogger(), self::directory());

        self::assertInstanceOf(SaveContactsDenied::class, $facade->saveContacts('m-2', []));
        self::assertInstanceOf(ProfileDenied::class, $facade->profile('m-2'));
        self::assertSame(ProfileUnavailable::DatabaseFailed, $facade->profile('m-1'), 'The own member passes the permission check.');
    }

    public function testEveryoneMayKeepTheirOwnContacts(): void
    {
        self::assertSame([NotfallkontaktePermission::OwnView, NotfallkontaktePermission::OwnManage], NotfallkontaktePermission::alwaysGranted());
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions): NotfallkontakteFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));

        return new NotfallkontakteFacade(self::persistence(), $security, new NullLogger(), self::directory());
    }

    /**
     * A member directory that hides m-hidden and fails for m-broken.
     */
    private static function directory(): MemberDirectory
    {
        return new readonly class implements MemberDirectory {
            #[\NoDiscard]
            public function isVisible(string $memberRef): bool|IsVisibleFailure
            {
                return 'm-broken' === $memberRef ? IsVisibleFailure::Failed : 'm-hidden' !== $memberRef;
            }
        };
    }

    private static function persistence(): Persistence
    {
        return new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
    }
}
