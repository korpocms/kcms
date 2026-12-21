<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Configuration\PublicApi\CacheDirectoryFailure;
use Kcms\Core\Configuration\PublicApi\DatabaseFailure;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\ParseDatabaseSettingsFailure;
use Kcms\Core\Database\PublicApi\MigrateFailure;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;
use Kcms\Features\Installation\Domain\Ports\MigrateDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\SaveDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\TestConnectionFailed;
use Kcms\Features\Installation\Domain\Ports\TestDatabaseError;
use Kcms\Features\Installation\Domain\Ports\TestDatabaseFailure;
use Kcms\Features\Installation\Domain\Ports\TestPrivilegeMissing;
use Psr\Log\LoggerInterface;

/**
 * The database connection in config/database.php (ADR 019) and the core
 * migrations of the active release (ADR 007). The test connects, then
 * tries the schema changes the migrations need. Each step connects on its
 * own, because the application's database handle exists only once the
 * setup is finished.
 */
final readonly class ConfiguredInstallationDatabase implements InstallationDatabase
{
    public function __construct(
        private InstallationConfiguration $configuration,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function test(DatabaseConnection $connection): ?TestDatabaseFailure
    {
        $persistence = $this->persistence(self::settings($connection));
        if ($persistence instanceof CacheDirectoryFailure) {
            return TestDatabaseError::ConfigurationInvalid;
        }

        try {
            try {
                $persistence->connection()->executeQuery('SELECT 1')->fetchOne();
            } catch (DbalException $error) {
                return new TestConnectionFailed(null, $error->getMessage());
            }

            $failure = new SchemaPrivilegeProbe()->run($persistence->connection());
        } finally {
            $persistence->connection()->close();
        }
        if (null === $failure) {
            return null;
        }

        return $failure->privilegeMissing
            ? new TestPrivilegeMissing($failure->step, $failure->serverMessage)
            : new TestConnectionFailed($failure->step, $failure->serverMessage);
    }

    #[\NoDiscard]
    public function save(DatabaseConnection $connection): ?SaveDatabaseFailure
    {
        $failure = $this->configuration->writeDatabase(self::settings($connection));
        if (null !== $failure) {
            $this->logger->error('Database configuration not written', ['failure' => $failure]);

            return SaveDatabaseFailure::FileNotWritten;
        }

        return null;
    }

    public function suggestion(): ?DatabaseSuggestion
    {
        if (!$this->configuration->paths->isDevelopmentRelease()) {
            return null;
        }
        $database = $this->configuration->database();
        if ($database instanceof DatabaseFailure) {
            $this->logger->warning('No database suggestion', ['failure' => $database]);

            return null;
        }
        $settings = $database->settings;

        return null === $settings ? null : new DatabaseSuggestion($settings->host, $settings->port, $settings->name, $settings->user);
    }

    #[\NoDiscard]
    public function migrate(): array|MigrateDatabaseFailure
    {
        $database = $this->configuration->database();
        if ($database instanceof DatabaseFailure) {
            $this->logger->error('Database configuration not read', ['failure' => $database]);

            return MigrateDatabaseFailure::ConfigurationInvalid;
        }
        if (null === $database->settings) {
            $this->logger->error('No database is configured');

            return MigrateDatabaseFailure::NotConfigured;
        }
        $persistence = $this->persistence($database->settings);
        if ($persistence instanceof CacheDirectoryFailure) {
            return MigrateDatabaseFailure::ConfigurationInvalid;
        }

        try {
            // The runner logs why a migration failed.
            $versions = new MigrationRunner($persistence, $this->logger)->migrate(MigrationSet::core($this->configuration->paths));
        } finally {
            $persistence->connection()->close();
        }

        return $versions instanceof MigrateFailure ? MigrateDatabaseFailure::MigrationFailed : $versions;
    }

    #[\NoDiscard]
    private function persistence(DatabaseSettings $settings): CacheDirectoryFailure|Persistence
    {
        $cacheDirectory = $this->configuration->cacheDirectory();
        if ($cacheDirectory instanceof CacheDirectoryFailure) {
            $this->logger->error('Cache configuration not read', ['failure' => $cacheDirectory]);

            return $cacheDirectory;
        }

        return new Persistence($settings, $cacheDirectory, $this->configuration->paths->isDevelopmentRelease());
    }

    private static function settings(DatabaseConnection $connection): DatabaseSettings
    {
        $settings = DatabaseSettings::parse($connection->host, $connection->port, $connection->name, $connection->user, $connection->password);
        if ($settings instanceof ParseDatabaseSettingsFailure) {
            throw new Unrecoverable('DatabaseConnection::parse() accepts only what DatabaseSettings::parse() accepts');
        }

        return $settings;
    }
}
