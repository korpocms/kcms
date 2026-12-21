<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\DataAccess;

use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\ParseDatabaseSettingsFailure;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\DatabaseSuggestion;
use Kcms\Features\Installation\Domain\Model\DatabaseTestFailure;
use Kcms\Features\Installation\Domain\Model\DatabaseTestProblem;
use Kcms\Features\Installation\Domain\Ports\InstallationDatabase;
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

    public function test(DatabaseConnection $connection): ?DatabaseTestFailure
    {
        try {
            $persistence = $this->persistence(self::settings($connection));
            $persistence->connection()->executeQuery('SELECT 1')->fetchOne();
        } catch (\Throwable $error) {
            return new DatabaseTestFailure(DatabaseTestProblem::ConnectionFailed, $error->getMessage());
        }

        try {
            return new SchemaPrivilegeProbe()->run($persistence->connection());
        } finally {
            $persistence->connection()->close();
        }
    }

    public function save(DatabaseConnection $connection): void
    {
        $this->configuration->writeDatabase(self::settings($connection));
    }

    public function suggestion(): ?DatabaseSuggestion
    {
        if (!$this->configuration->paths->isDevelopmentRelease()) {
            return null;
        }
        $settings = $this->configuration->database();

        return null === $settings ? null : new DatabaseSuggestion($settings->host, $settings->port, $settings->name, $settings->user);
    }

    public function migrate(): array
    {
        $settings = $this->configuration->database() ?? throw new \LogicException('No database is configured.');
        $persistence = $this->persistence($settings);

        try {
            return new MigrationRunner($persistence, $this->logger)->migrate(MigrationSet::core($this->configuration->paths));
        } finally {
            $persistence->connection()->close();
        }
    }

    private function persistence(DatabaseSettings $settings): Persistence
    {
        return new Persistence($settings, $this->configuration->cacheDirectory(), $this->configuration->paths->isDevelopmentRelease());
    }

    private static function settings(DatabaseConnection $connection): DatabaseSettings
    {
        $settings = DatabaseSettings::parse($connection->host, $connection->port, $connection->name, $connection->user, $connection->password);
        if ($settings instanceof DatabaseSettings) {
            return $settings;
        }

        // Transitional (ADR 036): Features/Installation is migrated in a later slice.
        throw new \InvalidArgumentException(match ($settings) {
            ParseDatabaseSettingsFailure::EmptyHost,
            ParseDatabaseSettingsFailure::EmptyName,
            ParseDatabaseSettingsFailure::EmptyUser => 'Host, database name, and user must not be empty.',
            ParseDatabaseSettingsFailure::InvalidPort => sprintf('Invalid database port %d.', $connection->port),
        });
    }
}
