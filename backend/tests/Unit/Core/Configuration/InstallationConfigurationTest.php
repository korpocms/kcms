<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class InstallationConfigurationTest extends TestCase
{
    private const array ENVIRONMENT = [
        'DB_HOST' => 'database',
        'DB_PORT' => '3307',
        'DB_NAME' => 'kcms',
        'DB_USER' => 'kcms',
        'DB_PASSWORD' => 'local',
    ];

    private TemporaryDirectory $temporary;

    private string $directory;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->directory = $this->temporary->path;
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testTheDevelopmentReleaseFallsBackToTheEnvironment(): void
    {
        $settings = $this->configuration('development', self::ENVIRONMENT)->database();

        self::assertEquals(new DatabaseSettings('database', 3307, 'kcms', 'kcms', 'local'), $settings);
    }

    public function testOtherReleasesNeverReadTheEnvironment(): void
    {
        self::assertNull($this->configuration('1.0.0', self::ENVIRONMENT)->database());
    }

    public function testOnlyTheDevelopmentReleaseLinksPluginDirectories(): void
    {
        $environment = ['KCMS_LINKED_PLUGINS' => 'plugins/example, plugins/gallery/ ,'];

        self::assertSame(['/srv/kcms/code/plugins/example', '/srv/kcms/code/plugins/gallery'], $this->configuration('development', $environment)->linkedPluginDirectories());
        self::assertSame([], $this->configuration('1.0.0', $environment)->linkedPluginDirectories());
        self::assertSame([], $this->configuration('development')->linkedPluginDirectories());
    }

    public function testLinkedPluginDirectoriesStayInsideTheCodeDirectory(): void
    {
        $this->expectException(\UnexpectedValueException::class);

        $this->configuration('development', ['KCMS_LINKED_PLUGINS' => 'plugins/../../etc'])->linkedPluginDirectories();
    }

    public function testWrittenDatabaseSettingsWinOverTheEnvironment(): void
    {
        $settings = new DatabaseSettings('db.example', 3306, 'verein', 'verein', 'secret');
        $this->configuration('development', self::ENVIRONMENT)->writeDatabase($settings);

        self::assertEquals($settings, $this->configuration('development', self::ENVIRONMENT)->database());
    }

    public function testInstanceSettingsHaveDefaults(): void
    {
        $configuration = $this->configuration('1.0.0');

        self::assertSame([], $configuration->instanceOrigins());
        self::assertFalse($configuration->debug());
        self::assertSame(90, $configuration->logRetentionDays());
    }

    public function testInstanceSettingsAreRead(): void
    {
        new ConfigurationStore($this->directory.'/data/config')->write('instance', [
            'origins' => ['https://verein.example'],
            'debug' => true,
            'logRetentionDays' => 30,
        ]);
        $configuration = $this->configuration('1.0.0');

        self::assertSame(['https://verein.example'], $configuration->instanceOrigins());
        self::assertTrue($configuration->debug());
        self::assertSame(30, $configuration->logRetentionDays());
    }

    public function testTheCacheDirectoryBelongsToTheCodeGeneration(): void
    {
        self::assertSame($this->directory.'/data/cache/1.0.0', $this->configuration('1.0.0')->cacheDirectory());

        new ConfigurationStore($this->directory.'/data/config')->write('cache', ['generation' => '1.0.0-plugins-3']);

        self::assertSame($this->directory.'/data/cache/1.0.0-plugins-3', $this->configuration('1.0.0')->cacheDirectory());
    }

    public function testTheUpdatePauseFileSetsTheRetryTime(): void
    {
        self::assertNull($this->configuration('1.0.0')->updatePauseRetryAfter());

        new ConfigurationStore($this->directory.'/data/tmp')->write('update-pause', ['retryAfter' => 5]);

        self::assertSame(5, $this->configuration('1.0.0')->updatePauseRetryAfter());
    }

    public function testInvalidEntriesAreReported(): void
    {
        new ConfigurationStore($this->directory.'/data/config')->write('instance', ['debug' => 'yes']);

        $this->expectException(\UnexpectedValueException::class);

        $this->configuration('1.0.0')->debug();
    }

    public function testThePathsFileIsValidated(): void
    {
        $paths = InstallationPaths::fromPathsFile(['code' => '/srv/kcms/releases/1.0.0/', 'data' => '/srv/kcms/data', 'release' => '1.0.0']);

        self::assertSame('/srv/kcms/releases/1.0.0', $paths->codeDirectory);
        self::assertSame('/srv/kcms/data/config', $paths->configDirectory());
        self::assertFalse($paths->isDevelopmentRelease());

        $this->expectException(\InvalidArgumentException::class);
        InstallationPaths::fromPathsFile(['code' => 'relative/path', 'data' => '/srv/kcms/data', 'release' => '1.0.0']);
    }

    /**
     * @param array<string, string> $environment
     */
    private function configuration(string $release, array $environment = []): InstallationConfiguration
    {
        $paths = new InstallationPaths('/srv/kcms/code', $this->directory.'/data', $release);

        return new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()), $environment);
    }
}
