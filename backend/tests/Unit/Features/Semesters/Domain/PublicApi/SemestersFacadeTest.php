<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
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
final class SemestersFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(SemestersFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(SemestersFacade): void $call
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
        $facade = new SemestersFacade($persistence, $security, new class implements MemberDirectory {
            public function members(): array
            {
                return [];
            }
        });

        $this->expectException(AuthorizationFailed::class);

        $call($facade);
    }

    /**
     * @return iterable<string, array{\Closure(SemestersFacade): void}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'semesters' => [static function (SemestersFacade $facade): void { $facade->semesters(); }];

        yield 'semester' => [static function (SemestersFacade $facade): void { $facade->semester('sem-1'); }];

        yield 'saveSemester' => [static function (SemestersFacade $facade): void { $facade->saveSemester(null, 'WS', '2026-10-01', '2027-03-31'); }];

        yield 'deleteSemester' => [static function (SemestersFacade $facade): void { $facade->deleteSemester('sem-1'); }];

        yield 'positions' => [static function (SemestersFacade $facade): void { $facade->positions(); }];

        yield 'savePosition' => [static function (SemestersFacade $facade): void { $facade->savePosition(null, 'Senior', 'x', true); }];

        yield 'reorderPositions' => [static function (SemestersFacade $facade): void { $facade->reorderPositions(['p-1']); }];

        yield 'archivePosition' => [static function (SemestersFacade $facade): void { $facade->archivePosition('p-1', true); }];

        yield 'deletePosition' => [static function (SemestersFacade $facade): void { $facade->deletePosition('p-1'); }];

        yield 'addAssignment' => [static function (SemestersFacade $facade): void { $facade->addAssignment('sem-1', 'p-1', 'm-1'); }];

        yield 'removeAssignment' => [static function (SemestersFacade $facade): void { $facade->removeAssignment('sem-1', 'p-1', 'm-1'); }];

        yield 'discharge' => [static function (SemestersFacade $facade): void { $facade->discharge('sem-1', 'p-1', 'm-1', true); }];

        yield 'memberChoices' => [static function (SemestersFacade $facade): void { $facade->memberChoices(); }];
    }
}
