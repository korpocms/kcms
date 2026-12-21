<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\PluginDiscovery;

use Kcms\Core\PluginDiscovery\PublicApi\PluginLoader;
use Kcms\Core\PluginDiscovery\PublicApi\PluginRejected;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Loads the fixture plugins in Fixtures/, each with its own namespace.
 *
 * @internal
 *
 * @coversNothing
 */
final class PluginLoaderTest extends TestCase
{
    public function testAnEntryClassIsLoadedFromThePluginDirectory(): void
    {
        $loader = new PluginLoader();

        $plugin = $loader->load($loader->manifest(__DIR__.'/Fixtures/loadable'));

        self::assertSame('KcmsPlugin\LoadableFixture\FixturePlugin', $plugin::class);
    }

    #[DataProvider('brokenPlugins')]
    public function testBrokenEntryClassesAreRejected(string $fixture, string $message): void
    {
        $loader = new PluginLoader();
        $manifest = $loader->manifest(__DIR__.'/Fixtures/'.$fixture);

        $this->expectExceptionObject(new PluginRejected($message));

        $loader->load($manifest);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function brokenPlugins(): iterable
    {
        yield 'missing entry class' => ['missing-entry', 'The entry class of the plugin "missing-entry" does not exist.'];

        yield 'no Plugin' => ['not-a-plugin', 'The entry class of the plugin "not-a-plugin" does not implement Kcms\PluginApi\Plugin.'];

        yield 'failing constructor' => ['failing-constructor', 'The entry class of the plugin "failing-constructor" failed to load.'];
    }

    public function testTheImplementedContractIsTheVersionOfTheContractPackage(): void
    {
        $package = json_decode((string) file_get_contents(dirname(__DIR__, 5).'/packages/plugin-api-php/composer.json'), true, 8, JSON_THROW_ON_ERROR);

        self::assertIsArray($package);
        self::assertSame($package['version'] ?? null, PluginLoader::CONTRACT_VERSION);
    }
}
