<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use PHPUnit\Framework\TestCase;

/**
 * The facade test of ARCH-17. Every protected method is called without its
 * permission and must fail with AuthorizationFailed. The Access facade has
 * no protected method yet: login, logout, and the session are public, and
 * the first administrator is guarded by "no user exists". This test pins
 * that list, so a new method gets a permission test or a reviewed
 * #[Unprotected].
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
        self::assertSame([], $protected, 'Add a test that calls the new method without its permission and expects AuthorizationFailed.');
    }
}
