<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsDenied;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationUnavailable;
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
final class OrganizationsFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $protected = [];
        foreach (new \ReflectionClass(OrganizationsFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor()) {
                self::assertSame([], $method->getAttributes(Unprotected::class), $method->getName());
                $protected[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $protected);
    }

    /**
     * @param \Closure(OrganizationsFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
        self::assertTrue($call(self::facadeFor(new Security(new NullLogger()))), 'A visitor without any permission is denied too.');
    }

    /**
     * @return iterable<string, array{\Closure(OrganizationsFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'list' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->list()) instanceof ListOrganizationsDenied ? $denied->principalIsAnonymous : null];

        yield 'organization' => [static fn (OrganizationsFacade $facade): ?bool => ($denied = $facade->organization('zollern-tuebingen')) instanceof OrganizationDenied ? $denied->principalIsAnonymous : null];
    }

    public function testTheListNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(ListOrganizationsUnavailable::DatabaseFailed, self::facade([OrganizationsPermission::View])->list());
    }

    public function testThePageNeedsTheDatabaseAfterThePermission(): void
    {
        self::assertSame(OrganizationUnavailable::DatabaseFailed, self::facade([OrganizationsPermission::View])->organization('zollern-tuebingen'));
    }

    /**
     * A facade whose database cannot be reached, for a user with the
     * permissions.
     *
     * @param list<OrganizationsPermission> $permissions
     */
    private static function facade(array $permissions): OrganizationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (OrganizationsPermission $permission): string => $permission->permissionName(), $permissions)));

        return self::facadeFor($security);
    }

    private static function facadeFor(Security $security): OrganizationsFacade
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new OrganizationsFacade($persistence, $security, new NullLogger());
    }
}
