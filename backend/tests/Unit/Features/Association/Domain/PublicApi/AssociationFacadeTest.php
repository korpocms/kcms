<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\AssociationPermission;
use Kcms\Features\Association\Domain\PublicApi\AssociationTheme;
use Kcms\Features\Association\Domain\PublicApi\NameFailure;
use Kcms\Features\Association\Domain\PublicApi\RemoveFaviconDenied;
use Kcms\Features\Association\Domain\PublicApi\RemoveFaviconRefused;
use Kcms\Features\Association\Domain\PublicApi\SaveFaviconDenied;
use Kcms\Features\Association\Domain\PublicApi\SaveFaviconRefused;
use Kcms\Features\Association\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Association\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Association\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Association\Domain\PublicApi\SettingsRefused;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method but the public name and
 * The facade test of ARCH-17: every method but the public name, favicon,
 * and theme is protected, and each returns its denied failure for a user without the
 * feature's permission, before it touches the database or the
 * configuration.
 *
 * @internal
 *
 * @coversNothing
 */
final class AssociationFacadeTest extends TestCase
{
    public function testEveryMethodButTheNameTheFaviconAndTheThemeIsProtected(): void
    {
        $methods = [];
        $unprotected = [];
        foreach (new \ReflectionClass(AssociationFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if ($method->isConstructor()) {
                continue;
            }
            if ([] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            } else {
                $unprotected[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
        self::assertSame(['name', 'favicon', 'theme'], $unprotected);
    }

    /**
     * @param \Closure(AssociationFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(AssociationFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'settings' => [static fn (AssociationFacade $facade): ?bool => ($denied = $facade->settings()) instanceof SettingsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveSettings' => [static fn (AssociationFacade $facade): ?bool => ($denied = $facade->saveSettings('Corps Beispiel', ['https://verein.example'], AssociationTheme::Green, 'https://verein.example')) instanceof SaveSettingsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveFavicon' => [static fn (AssociationFacade $facade): ?bool => ($denied = $facade->saveFavicon('/nonexistent/favicon.png')) instanceof SaveFaviconDenied ? $denied->principalIsAnonymous : null];

        yield 'removeFavicon' => [static fn (AssociationFacade $facade): ?bool => ($denied = $facade->removeFavicon()) instanceof RemoveFaviconDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $facade = self::facade([AssociationPermission::ManageSettings->value]);

        self::assertSame(AssociationTheme::Violet, $facade->theme());
        self::assertSame(NameFailure::DatabaseFailed, $facade->name());
        self::assertSame(SettingsRefused::DatabaseFailed, $facade->settings());
        self::assertSame(SaveSettingsRefused::DatabaseFailed, $facade->saveSettings('Corps Beispiel', ['https://verein.example'], AssociationTheme::Green, 'https://verein.example'));
        self::assertSame(SaveFaviconRefused::DatabaseFailed, $facade->saveFavicon('/nonexistent/favicon.png'));
        self::assertSame(RemoveFaviconRefused::DatabaseFailed, $facade->removeFavicon());
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions): AssociationFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', '/nonexistent/kcms-data', '1.0.0');

        return new AssociationFacade(
            new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true),
            new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory())),
            new FrozenClock(),
            $security,
            new NullLogger(),
            $paths->storageDirectory().'/core/association',
        );
    }
}
