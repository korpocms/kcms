<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\AllowedPrivateHostsFailure;
use Kcms\Core\Configuration\PublicApi\CacheDirectoryFailure;
use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\DatabaseFailure;
use Kcms\Core\Configuration\PublicApi\DatabaseLookup;
use Kcms\Core\Configuration\PublicApi\DebugFailure;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Configuration\PublicApi\InstanceThemeFailure;
use Kcms\Core\Configuration\PublicApi\LogRetentionDaysFailure;
use Kcms\Core\Configuration\PublicApi\PerformanceRetentionDaysFailure;
use Kcms\Core\Configuration\PublicApi\UpdatePause;
use Kcms\Core\Configuration\PublicApi\UpdatePauseFailure;
use Kcms\Core\Configuration\PublicApi\WriteDatabaseFailure;
use Kcms\Core\Configuration\PublicApi\WriteInstanceOriginsFailure;
use Kcms\Core\Configuration\PublicApi\WriteInstanceThemeFailure;
use Kcms\Core\Configuration\PublicApi\WriteUpdatePauseFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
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
        $lookup = $this->configuration('development', self::ENVIRONMENT)->database();

        self::assertEquals(new DatabaseLookup(ConfigurationFixtures::database('database', 3307, 'kcms', 'kcms', 'local')), $lookup);
    }

    public function testOtherReleasesNeverReadTheEnvironment(): void
    {
        self::assertEquals(new DatabaseLookup(null), $this->configuration('1.0.0', self::ENVIRONMENT)->database());
    }

    public function testWrittenDatabaseSettingsWinOverTheEnvironment(): void
    {
        $settings = ConfigurationFixtures::database('db.example', 3306, 'verein', 'verein', 'secret');
        self::assertNull($this->configuration('development', self::ENVIRONMENT)->writeDatabase($settings));

        self::assertEquals(new DatabaseLookup($settings), $this->configuration('development', self::ENVIRONMENT)->database());
    }

    public function testInvalidEnvironmentSettingsAreReported(): void
    {
        $configuration = $this->configuration('development', ['DB_PORT' => 'none'] + self::ENVIRONMENT);

        self::assertSame(DatabaseFailure::EnvironmentInvalid, $configuration->database());
    }

    /**
     * @param array<mixed> $values
     */
    #[DataProvider('invalidDatabaseFiles')]
    public function testInvalidDatabaseFilesAreReported(array $values): void
    {
        $this->writeConfig('database', $values);

        self::assertSame(DatabaseFailure::FileInvalid, $this->configuration('development', self::ENVIRONMENT)->database());
    }

    /**
     * @return iterable<string, array{array<mixed>}>
     */
    public static function invalidDatabaseFiles(): iterable
    {
        yield 'missing password' => [['host' => 'db', 'port' => 3306, 'name' => 'kcms', 'user' => 'kcms']];

        yield 'port as string' => [['host' => 'db', 'port' => '3306', 'name' => 'kcms', 'user' => 'kcms', 'password' => '']];

        yield 'empty host' => [['host' => '', 'port' => 3306, 'name' => 'kcms', 'user' => 'kcms', 'password' => '']];
    }

    public function testAMalformedDatabaseFileIsReported(): void
    {
        mkdir($this->directory.'/data/config', 0o777, true);
        file_put_contents($this->directory.'/data/config/database.php', '<?php return getenv();');

        self::assertSame(DatabaseFailure::FileMalformed, $this->configuration('1.0.0')->database());
    }

    public function testAFailedDatabaseWriteIsReported(): void
    {
        mkdir($this->directory);
        file_put_contents($this->directory.'/data', '');
        $settings = ConfigurationFixtures::database('db.example', 3306, 'verein', 'verein', 'secret');

        self::assertSame(WriteDatabaseFailure::DirectoryNotCreated, $this->configuration('1.0.0')->writeDatabase($settings));
    }

    public function testInstanceSettingsHaveDefaults(): void
    {
        $configuration = $this->configuration('1.0.0');

        self::assertSame([], $configuration->instanceOrigins());
        self::assertSame([], $configuration->allowedPrivateHosts());
        self::assertFalse($configuration->debug());
        self::assertSame(90, $configuration->logRetentionDays());
        self::assertSame(90, $configuration->performanceRetentionDays());
    }

    public function testInstanceSettingsAreRead(): void
    {
        $this->writeConfig('instance', [
            'origins' => ['https://verein.example'],
            'debug' => true,
            'logRetentionDays' => 30,
            'performanceRetentionDays' => 14,
        ]);
        $this->writeConfig('network', ['allowedPrivateHosts' => ['repository:8080']]);
        $configuration = $this->configuration('1.0.0');

        self::assertSame(['https://verein.example'], $configuration->instanceOrigins());
        self::assertSame(['repository:8080'], $configuration->allowedPrivateHosts());
        self::assertTrue($configuration->debug());
        self::assertSame(30, $configuration->logRetentionDays());
        self::assertSame(14, $configuration->performanceRetentionDays());
    }

    public function testInvalidEntriesAreReported(): void
    {
        $this->writeConfig('instance', ['origins' => ['https://verein.example', 7], 'debug' => 'yes', 'logRetentionDays' => 0, 'performanceRetentionDays' => '90']);
        $this->writeConfig('network', ['allowedPrivateHosts' => ['http://repository']]);
        $this->writeConfig('cache', ['generation' => '../outside']);
        $configuration = $this->configuration('1.0.0');

        self::assertSame(InstanceOriginsFailure::EntryInvalid, $configuration->instanceOrigins());
        self::assertSame(AllowedPrivateHostsFailure::EntryInvalid, $configuration->allowedPrivateHosts());
        self::assertSame(DebugFailure::EntryInvalid, $configuration->debug());
        self::assertSame(LogRetentionDaysFailure::EntryInvalid, $configuration->logRetentionDays());
        self::assertSame(PerformanceRetentionDaysFailure::EntryInvalid, $configuration->performanceRetentionDays());
        self::assertSame(CacheDirectoryFailure::EntryInvalid, $configuration->cacheDirectory());
    }

    public function testMalformedFilesAreReported(): void
    {
        mkdir($this->directory.'/data/config', 0o777, true);
        mkdir($this->directory.'/data/tmp', 0o777, true);
        foreach (['instance', 'network', 'cache'] as $name) {
            file_put_contents($this->directory.'/data/config/'.$name.'.php', '<?php return [FOO];');
        }
        file_put_contents($this->directory.'/data/tmp/update-pause.php', '<?php return [FOO];');
        $configuration = $this->configuration('1.0.0');

        self::assertSame(InstanceOriginsFailure::FileMalformed, $configuration->instanceOrigins());
        self::assertSame(AllowedPrivateHostsFailure::FileMalformed, $configuration->allowedPrivateHosts());
        self::assertSame(DebugFailure::FileMalformed, $configuration->debug());
        self::assertSame(LogRetentionDaysFailure::FileMalformed, $configuration->logRetentionDays());
        self::assertSame(PerformanceRetentionDaysFailure::FileMalformed, $configuration->performanceRetentionDays());
        self::assertSame(CacheDirectoryFailure::FileMalformed, $configuration->cacheDirectory());
        self::assertSame(UpdatePauseFailure::FileMalformed, $configuration->updatePause());
    }

    public function testWritingTheOriginsKeepsTheOtherInstanceSettings(): void
    {
        $store = new ConfigurationStore($this->directory.'/data/config');
        self::assertNull($store->write('instance', ['origins' => ['https://old.example'], 'debug' => true, 'logRetentionDays' => 30]));
        $configuration = $this->configuration('1.0.0');
        self::assertSame(['https://old.example'], $configuration->instanceOrigins());

        self::assertNull($configuration->writeInstanceOrigins(['https://verein.example', 'http://localhost:5173']));

        self::assertSame(['https://verein.example', 'http://localhost:5173'], $configuration->instanceOrigins());
        self::assertEquals(new ConfigurationLookup(['origins' => ['https://verein.example', 'http://localhost:5173'], 'debug' => true, 'logRetentionDays' => 30]), $store->read('instance'));
        self::assertSame(['https://verein.example', 'http://localhost:5173'], $this->configuration('1.0.0')->instanceOrigins());
    }

    public function testWritingTheOriginsCreatesTheInstanceFile(): void
    {
        self::assertNull($this->configuration('1.0.0')->writeInstanceOrigins([]));

        self::assertEquals(new ConfigurationLookup(['origins' => []]), new ConfigurationStore($this->directory.'/data/config')->read('instance'));
    }

    public function testAMalformedInstanceFileIsNotOverwritten(): void
    {
        mkdir($this->directory.'/data/config', 0o777, true);
        file_put_contents($this->directory.'/data/config/instance.php', '<?php return [FOO];');

        self::assertSame(WriteInstanceOriginsFailure::FileMalformed, $this->configuration('1.0.0')->writeInstanceOrigins(['https://verein.example']));
        self::assertSame('<?php return [FOO];', file_get_contents($this->directory.'/data/config/instance.php'));
    }

    public function testWritingTheThemeKeepsTheOtherInstanceSettings(): void
    {
        $this->writeConfig('instance', ['origins' => ['https://verein.example'], 'debug' => true]);
        $configuration = $this->configuration('1.0.0');
        self::assertSame('', $configuration->instanceTheme());

        self::assertNull($configuration->writeInstanceTheme('green'));

        self::assertSame('green', $configuration->instanceTheme());
        $reread = $this->configuration('1.0.0');
        self::assertSame(['green', ['https://verein.example'], true], [$reread->instanceTheme(), $reread->instanceOrigins(), $reread->debug()]);
        self::assertNull($reread->writeInstanceOrigins([]));
        self::assertSame('green', $this->configuration('1.0.0')->instanceTheme());
    }

    public function testAnUnusableThemeIsReported(): void
    {
        $this->writeConfig('instance', ['theme' => 7]);
        self::assertSame(InstanceThemeFailure::EntryInvalid, $this->configuration('1.0.0')->instanceTheme());

        file_put_contents($this->directory.'/data/config/instance.php', 'not a configuration file');
        self::assertSame(InstanceThemeFailure::FileMalformed, $this->configuration('1.0.0')->instanceTheme());
        self::assertSame(WriteInstanceThemeFailure::FileMalformed, $this->configuration('1.0.0')->writeInstanceTheme('green'));
    }

    public function testTheCacheDirectoryBelongsToTheCodeGeneration(): void
    {
        self::assertSame($this->directory.'/data/cache/1.0.0', $this->configuration('1.0.0')->cacheDirectory());

        $this->writeConfig('cache', ['generation' => '1.0.0-plugins-3']);

        self::assertSame($this->directory.'/data/cache/1.0.0-plugins-3', $this->configuration('1.0.0')->cacheDirectory());
    }

    public function testTheUpdatePauseFileSetsTheRetryTime(): void
    {
        $configuration = $this->configuration('1.0.0');
        self::assertEquals(new UpdatePause(), $configuration->updatePause());

        self::assertNull($configuration->writeUpdatePause(5, 'update-1'));

        self::assertEquals(new UpdatePause(5, 'update-1'), $configuration->updatePause());

        self::assertNull($configuration->removeUpdatePause());

        self::assertEquals(new UpdatePause(), $configuration->updatePause());
    }

    public function testInvalidPauseValuesFallBackToDefaults(): void
    {
        self::assertNull(new ConfigurationStore($this->directory.'/data/tmp')->write('update-pause', ['retryAfter' => -1, 'verifying' => '']));

        self::assertEquals(new UpdatePause(30), $this->configuration('1.0.0')->updatePause());
    }

    public function testAFailedPauseWriteIsReported(): void
    {
        mkdir($this->directory.'/data/tmp/update-pause.php', 0o777, true);
        file_put_contents($this->directory.'/data/tmp/update-pause.php/keep', '');
        $configuration = $this->configuration('1.0.0');

        self::assertSame(WriteUpdatePauseFailure::FileNotReplaced, $configuration->writeUpdatePause(5));
    }

    /**
     * @param array<mixed> $values
     */
    private function writeConfig(string $name, array $values): void
    {
        self::assertNull(new ConfigurationStore($this->directory.'/data/config')->write($name, $values));
    }

    /**
     * @param array<string, string> $environment
     */
    private function configuration(string $release, array $environment = []): InstallationConfiguration
    {
        $paths = ConfigurationFixtures::paths('/srv/kcms/code', $this->directory.'/data', $release);

        return new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()), $environment);
    }
}
