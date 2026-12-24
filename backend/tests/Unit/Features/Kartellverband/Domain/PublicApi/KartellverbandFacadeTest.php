<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Kartellverband\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandFacade;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandPermission;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberUnavailable;
use Kcms\Features\Kartellverband\Domain\PublicApi\ProfileDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\ProfileUnavailable;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberDenied;
use Kcms\Features\Kartellverband\Domain\PublicApi\SetKvNumberRefused;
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
     * @param \Closure(KartellverbandFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(KartellverbandFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'kvNumber' => [static fn (KartellverbandFacade $facade): ?bool => ($denied = $facade->kvNumber('m-1')) instanceof KvNumberDenied ? $denied->principalIsAnonymous : null];

        yield 'profile' => [static fn (KartellverbandFacade $facade): ?bool => ($denied = $facade->profile('m-1')) instanceof ProfileDenied ? $denied->principalIsAnonymous : null];

        yield 'setKvNumber' => [static fn (KartellverbandFacade $facade): ?bool => ($denied = $facade->setKvNumber('m-1', 'A12')) instanceof SetKvNumberDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $facade = self::facade([KartellverbandPermission::AllView->value, KartellverbandPermission::AllManage->value]);

        self::assertSame(KvNumberUnavailable::DatabaseFailed, $facade->kvNumber('m-1'));
        self::assertSame(ProfileUnavailable::DatabaseFailed, $facade->profile('m-1'));
        self::assertSame(SetKvNumberRefused::DatabaseFailed, $facade->setKvNumber('m-1', 'A12'));
        self::assertSame(SetKvNumberRefused::Malformed, $facade->setKvNumber('m-1', 'a12'), 'The form is checked before the database.');
    }

    public function testTheOwnPermissionCoversOnlyTheOwnMember(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['kartellverband.own.manage', 'kartellverband.own.view'], ['members.member:m-1']));
        $facade = new KartellverbandFacade(new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true), $security, new NullLogger());

        self::assertInstanceOf(SetKvNumberDenied::class, $facade->setKvNumber('m-2', 'A12'));
        self::assertInstanceOf(ProfileDenied::class, $facade->profile('m-2'));
        self::assertSame(SetKvNumberRefused::DatabaseFailed, $facade->setKvNumber('m-1', 'A12'), 'The own member passes the permission check.');
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions): KartellverbandFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new KartellverbandFacade($persistence, $security, new NullLogger());
    }
}
