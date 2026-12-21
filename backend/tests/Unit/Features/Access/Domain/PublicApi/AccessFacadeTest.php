<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17. Every protected method is called without its
 * permission and must fail with AuthorizationFailed. Login, logout, and
 * the session are public, and the first administrator is guarded by "no
 * user exists". This test pins both lists, so a new method gets a
 * permission test or a reviewed #[Unprotected].
 *
 * @internal
 *
 * @coversNothing
 */
final class AccessFacadeTest extends TestCase
{
    public function testOnlyTheReviewedMethodsAreUnprotected(): void
    {
        $unprotected = [];
        $protected = [];
        foreach (new \ReflectionClass(AccessFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if ($method->isConstructor()) {
                continue;
            }
            if ([] === $method->getAttributes(Unprotected::class)) {
                $protected[] = $method->getName();
            } else {
                $unprotected[] = $method->getName();
            }
        }

        self::assertSame(['expiringTables', 'resolvePrincipal', 'login', 'logout', 'currentSession', 'createFirstAdministrator'], $unprotected);
        self::assertSame(['users', 'accountSummaries', 'createUser', 'setAdministrator', 'setBlocked', 'groupPermissions', 'setGroupPermissions'], $protected, 'Add a test that calls the new method without its permission and expects AuthorizationFailed.');
    }

    /**
     * @param \Closure(AccessFacade): void $call
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-2'), []));
        $access = new AccessFacade(new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true), new FrozenClock(), $security, new NullLogger(), [], []);

        $this->expectException(AuthorizationFailed::class);

        $call($access);
    }

    /**
     * @return iterable<string, array{\Closure(AccessFacade): void}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'users' => [static function (AccessFacade $access): void { $access->users(); }];

        yield 'accountSummaries' => [static function (AccessFacade $access): void { $access->accountSummaries(); }];

        yield 'createUser' => [static function (AccessFacade $access): void { $access->createUser('ben@verein.example', 'Ben Berg'); }];

        yield 'setAdministrator' => [static function (AccessFacade $access): void { $access->setAdministrator('u-1', true); }];

        yield 'setBlocked' => [static function (AccessFacade $access): void { $access->setBlocked('u-1', true); }];

        yield 'groupPermissions' => [static function (AccessFacade $access): void { $access->groupPermissions('semesters.position:p-1'); }];

        yield 'setGroupPermissions' => [static function (AccessFacade $access): void { $access->setGroupPermissions('semesters.position:p-1', []); }];
    }
}
