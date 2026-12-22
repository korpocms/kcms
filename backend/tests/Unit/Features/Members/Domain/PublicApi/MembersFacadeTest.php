<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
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
final class MembersFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(MembersFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(MembersFacade): void $call
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(new UserReference('u-1'), []));
        $persistence = new Persistence(new DatabaseSettings('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $clock = new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22');
            }
        };
        $facade = new MembersFacade($persistence, $clock, $security);

        $this->expectException(AuthorizationFailed::class);

        $call($facade);
    }

    /**
     * @return iterable<string, array{\Closure(MembersFacade): void}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'memberFields' => [static function (MembersFacade $facade): void { $facade->memberFields('m-1'); }];

        yield 'saveMemberFields' => [static function (MembersFacade $facade): void { $facade->saveMemberFields('m-1', 'kartellverband', []); }];

        yield 'members' => [static function (MembersFacade $facade): void { $facade->members(); }];

        yield 'saveDates' => [static function (MembersFacade $facade): void { $facade->saveDates('m-1', '2026-01-01', null); }];

        yield 'memberNames' => [static function (MembersFacade $facade): void { $facade->memberNames(); }];

        yield 'accountChoices' => [static function (MembersFacade $facade): void { $facade->accountChoices(); }];

        yield 'linkAccount' => [static function (MembersFacade $facade): void { $facade->linkAccount('m-1', 'u-1'); }];

        yield 'member' => [static function (MembersFacade $facade): void { $facade->member('m-1'); }];

        yield 'createMember' => [static function (MembersFacade $facade): void { $facade->createMember('Max', 'Muster'); }];

        yield 'saveMember' => [static function (MembersFacade $facade): void { $facade->saveMember(null, 'Max', 'Muster'); }];

        yield 'deleteMember' => [static function (MembersFacade $facade): void { $facade->deleteMember('m-1'); }];

        yield 'addStatusChange' => [static function (MembersFacade $facade): void { $facade->addStatusChange('m-1', 's-1', '2026-01-01'); }];

        yield 'updateStatusChange' => [static function (MembersFacade $facade): void { $facade->updateStatusChange('m-1', 'c-1', 's-1', '2026-01-01'); }];

        yield 'removeStatusChange' => [static function (MembersFacade $facade): void { $facade->removeStatusChange('m-1', 'c-1'); }];

        yield 'statuses' => [static function (MembersFacade $facade): void { $facade->statuses(); }];

        yield 'saveStatus' => [static function (MembersFacade $facade): void { $facade->saveStatus(null, 'Fux', true); }];

        yield 'reorderStatuses' => [static function (MembersFacade $facade): void { $facade->reorderStatuses(['s-1']); }];

        yield 'deleteStatus' => [static function (MembersFacade $facade): void { $facade->deleteStatus('s-1'); }];
    }
}
