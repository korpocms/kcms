<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Registration\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is called without its
 * permission and must fail with AuthorizationFailed.
 *
 * @internal
 *
 * @coversNothing
 */
final class RegistrationFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(RegistrationFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(RegistrationFacade): void $call
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $accounts = new class implements AccountCreator {
            public function createAccount(string $email, string $displayName): string
            {
                return 'u-1';
            }
        };
        $members = new class implements Memberships {
            public function members(): array
            {
                return [];
            }

            public function createMember(string $firstName, string $lastName, string $accountId): void {}

            public function linkMember(string $memberId, string $accountId): void {}
        };
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $facade = new RegistrationFacade($persistence, new FrozenClock(), $security, new NullLogger(), $accounts, $members);

        $this->expectException(AuthorizationFailed::class);

        $call($facade);
    }

    /**
     * @return iterable<string, array{\Closure(RegistrationFacade): void}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'submit' => [static function (RegistrationFacade $facade): void { $facade->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''); }];

        yield 'requests' => [static function (RegistrationFacade $facade): void { $facade->requests(); }];

        yield 'create' => [static function (RegistrationFacade $facade): void { $facade->create('r-1', null); }];

        yield 'memberChoices' => [static function (RegistrationFacade $facade): void { $facade->memberChoices(); }];

        yield 'archive' => [static function (RegistrationFacade $facade): void { $facade->archive('r-1'); }];

        yield 'restore' => [static function (RegistrationFacade $facade): void { $facade->restore('r-1'); }];
    }
}
