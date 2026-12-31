<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Scheduler\PublicApi\Scheduler;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Packages\Domain\PublicApi\CheckForUpdatesDenied;
use Kcms\Features\Packages\Domain\PublicApi\CheckForUpdatesRefused;
use Kcms\Features\Packages\Domain\PublicApi\InstallUpdateDenied;
use Kcms\Features\Packages\Domain\PublicApi\InstallUpdateRefused;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFacade;
use Kcms\Features\Packages\Domain\PublicApi\PackagesPermission;
use Kcms\Features\Packages\Domain\PublicApi\SaveUpdateModeDenied;
use Kcms\Features\Packages\Domain\PublicApi\SaveUpdateModeRefused;
use Kcms\Features\Packages\Domain\PublicApi\UpdateMode;
use Kcms\Features\Packages\Domain\PublicApi\UpdatesDenied;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17 for the Packages feature, and its answers
 * while the database is unreachable. The integration tests cover the
 * rest.
 *
 * @internal
 *
 * @coversNothing
 */
final class PackagesFacadeTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private ?PackagesFacade $facade = null;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(PackagesFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(PackagesFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call($this->facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(PackagesFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'updates' => [static fn (PackagesFacade $facade): ?bool => ($denied = $facade->updates()) instanceof UpdatesDenied ? $denied->principalIsAnonymous : null];

        yield 'checkForUpdates' => [static fn (PackagesFacade $facade): ?bool => ($denied = $facade->checkForUpdates()) instanceof CheckForUpdatesDenied ? $denied->principalIsAnonymous : null];

        yield 'installUpdate' => [static fn (PackagesFacade $facade): ?bool => ($denied = $facade->installUpdate('u-1')) instanceof InstallUpdateDenied ? $denied->principalIsAnonymous : null];

        yield 'saveUpdateMode' => [static fn (PackagesFacade $facade): ?bool => ($denied = $facade->saveUpdateMode(UpdateMode::Manual)) instanceof SaveUpdateModeDenied ? $denied->principalIsAnonymous : null];
    }

    public function testWithoutADatabaseNothingIsCheckedOrInstalled(): void
    {
        $facade = $this->facade([PackagesPermission::ManageUpdates->value]);

        self::assertSame(CheckForUpdatesRefused::CheckFailed, $facade->checkForUpdates());
        self::assertSame(InstallUpdateRefused::UpdatesUnavailable, $facade->installUpdate('u-1'));
    }

    public function testTheModeIsStored(): void
    {
        $facade = $this->facade([PackagesPermission::ManageUpdates->value]);
        $configuration = new ConfigurationStore($this->temporary->path.'/data/config');

        self::assertNull($facade->saveUpdateMode(UpdateMode::Manual));
        self::assertEquals(new ConfigurationLookup(['mode' => 'manual']), $configuration->read('updates'));

        self::assertNull($facade->saveUpdateMode(UpdateMode::Automatic));
        self::assertEquals(new ConfigurationLookup(['mode' => 'automatic']), $configuration->read('updates'));
    }

    public function testAModeThatCannotBeStoredIsRefused(): void
    {
        // A file where the configuration directory belongs.
        mkdir($this->temporary->path.'/data', 0o700, true);
        file_put_contents($this->temporary->path.'/data/config', '');

        self::assertSame(SaveUpdateModeRefused::StorageFailed, $this->facade([PackagesPermission::ManageUpdates->value])->saveUpdateMode(UpdateMode::Manual));
    }

    /**
     * @param list<string> $permissions
     */
    private function facade(array $permissions): PackagesFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $paths = ConfigurationFixtures::paths($this->temporary->path.'/code', $this->temporary->path.'/data', '0.1.0');
        $persistence = new Persistence(ConfigurationFixtures::database('unreachable.invalid', 3306, 'kcms', 'kcms', ''), $this->temporary->path, false);
        $clock = new FrozenClock();

        return $this->facade = new PackagesFacade(
            $persistence,
            $security,
            $clock,
            new NullLogger(),
            new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()), []),
            $this->temporary->path.'/www',
            new HttpClient([], [], 'marker'),
            fn (): Scheduler => new Scheduler($persistence, $clock, new NullLogger(), $paths, $this->facade?->jobs() ?? []),
        );
    }
}
