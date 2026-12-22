<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Exception as DbalException;
use Doctrine\Migrations\Configuration\Configuration;
use Doctrine\Migrations\Configuration\Connection\ExistingConnection;
use Doctrine\Migrations\Configuration\Migration\ExistingConfiguration;
use Doctrine\Migrations\DependencyFactory;
use Doctrine\Migrations\Exception\MigrationException;
use Doctrine\Migrations\Finder\Exception\InvalidDirectory;
use Doctrine\Migrations\Finder\Exception\NameIsReserved;
use Doctrine\Migrations\Metadata\Storage\TableMetadataStorageConfiguration;
use Doctrine\Migrations\MigratorConfiguration;
use Doctrine\Migrations\Version\Direction;
use Psr\Log\LoggerInterface;

/**
 * Runs migrations through the PHP API of Doctrine Migrations, without a
 * console (ADR 006). Migrations run only when the setup or update
 * workflows call this explicitly, never on normal startup (ADR 007).
 *
 * MariaDB and MySQL commit schema changes immediately, so migrations run
 * outside transactions; recovery relies on the snapshot taken before an
 * update (ADR 018).
 */
final readonly class MigrationRunner
{
    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    /**
     * Runs every migration of the set that has not run yet, in version
     * order.
     *
     * @return list<string>|MigrateFailure the versions that ran
     */
    #[\NoDiscard]
    public function migrate(MigrationSet $set): array|MigrateFailure
    {
        try {
            $dependencies = $this->dependencies($set);
            $dependencies->getMetadataStorage()->ensureInitialized();
            $versions = array_values(array_map(
                static fn ($migration) => $migration->getVersion(),
                $dependencies->getMigrationStatusCalculator()->getNewMigrations()->getItems(),
            ));
            if ([] === $versions) {
                return [];
            }

            $plan = $dependencies->getMigrationPlanCalculator()->getPlanForVersions($versions, Direction::UP);
            $dependencies->getMigrator()->migrate($plan, new MigratorConfiguration()->setAllOrNothing(false));
        } catch (InvalidDirectory $e) {
            $this->failed($set, $e);

            return MigrateFailure::DirectoryMissing;
        } catch (MigrationException|NameIsReserved $e) {
            $this->failed($set, $e);

            return MigrateFailure::MigrationFailed;
        } catch (DbalException $e) {
            $this->failed($set, $e);

            return MigrateFailure::DatabaseFailed;
        }
        $this->logger->info('Migrations ran', ['history' => $set->historyTable, 'versions' => array_map(strval(...), $versions)]);

        return array_map(strval(...), $versions);
    }

    /**
     * The versions of the set that have not run yet.
     *
     * @return list<string>|PendingMigrationsFailure
     */
    #[\NoDiscard]
    public function pending(MigrationSet $set): array|PendingMigrationsFailure
    {
        try {
            $migrations = $this->dependencies($set)->getMigrationStatusCalculator()->getNewMigrations()->getItems();
        } catch (InvalidDirectory $e) {
            $this->failed($set, $e);

            return PendingMigrationsFailure::DirectoryMissing;
        } catch (MigrationException|NameIsReserved $e) {
            $this->failed($set, $e);

            return PendingMigrationsFailure::MigrationFailed;
        } catch (DbalException $e) {
            $this->failed($set, $e);

            return PendingMigrationsFailure::DatabaseFailed;
        }

        return array_values(array_map(static fn ($migration): string => (string) $migration->getVersion(), $migrations));
    }

    /**
     * Logs the details that the failure of migrate() or pending() leaves out.
     */
    private function failed(MigrationSet $set, \Throwable $error): void
    {
        $this->logger->error('Migrations failed', ['history' => $set->historyTable, 'exception' => $error]);
    }

    private function dependencies(MigrationSet $set): DependencyFactory
    {
        $storage = new TableMetadataStorageConfiguration();
        $storage->setTableName($set->historyTable);

        $configuration = new Configuration();
        $configuration->addMigrationsDirectory($set->namespace, $set->directory);
        $configuration->setMetadataStorageConfiguration($storage);
        $configuration->setAllOrNothing(false);
        $configuration->setTransactional(false);
        $configuration->setCheckDatabasePlatform(false);

        return DependencyFactory::fromConnection(
            new ExistingConfiguration($configuration),
            new ExistingConnection($this->persistence->connection()),
            $this->logger,
        );
    }
}
