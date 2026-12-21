<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Kartellverband\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is protected, and each fails
 * with AuthorizationFailed for a user without the feature's permissions,
 * before it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class KartellverbandFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(KartellverbandFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(KartellverbandFacade): void $call
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), []));
        $persistence = new Persistence(new DatabaseSettings('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $facade = new KartellverbandFacade($persistence, $security);

        $this->expectException(AuthorizationFailed::class);

        $call($facade);
    }

    /**
     * @return iterable<string, array{\Closure(KartellverbandFacade): void}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'kvNumber' => [static function (KartellverbandFacade $facade): void { $facade->kvNumber('m-1'); }];

        yield 'profile' => [static function (KartellverbandFacade $facade): void { $facade->profile('m-1'); }];

        yield 'setKvNumber' => [static function (KartellverbandFacade $facade): void { $facade->setKvNumber('m-1', 'A12'); }];
    }

    public function testTheOwnPermissionCoversOnlyTheOwnMember(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), ['kartellverband.own.manage', 'kartellverband.own.view'], ['members.member:m-1']));
        $facade = new KartellverbandFacade(new Persistence(new DatabaseSettings('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true), $security);

        $this->expectException(AuthorizationFailed::class);

        $facade->setKvNumber('m-2', 'A12');
    }
}
