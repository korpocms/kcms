<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Domain\PublicApi;

use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Installation\Domain\PublicApi\InstallationFacade;
use PHPUnit\Framework\TestCase;

/**
 * The facade test of ARCH-17. No user exists before the setup is
 * finished, so the setup steps are protected by the claim instead of a
 * permission. This test pins the list of unprotected methods, so a new
 * method gets a permission test or a reviewed #[Unprotected].
 *
 * @internal
 *
 * @coversNothing
 */
final class InstallationFacadeTest extends TestCase
{
    public function testOnlyTheReviewedMethodsAreUnprotected(): void
    {
        $unprotected = [];
        $protected = [];
        foreach (new \ReflectionClass(InstallationFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if ($method->isConstructor()) {
                continue;
            }
            if ([] === $method->getAttributes(Unprotected::class)) {
                $protected[] = $method->getName();
            } else {
                $unprotected[] = $method->getName();
            }
        }

        self::assertSame(['isInstalled', 'status', 'claim', 'configureDatabase', 'migrate', 'createAdministrator'], $unprotected);
        self::assertSame([], $protected, 'Add a test that calls the new method without its permission and expects AuthorizationFailed.');
    }
}
