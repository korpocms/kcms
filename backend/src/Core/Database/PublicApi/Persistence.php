<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\DriverManager;
use Doctrine\ORM\EntityManager;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\ORMSetup;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Cache\Adapter\PhpFilesAdapter;

/**
 * The handle to the installation's database (ADR 006). Assemblies pass it
 * on to their DataAccess adapters without naming Doctrine; only the
 * adapters and the Database module call its methods. The connection and
 * the entity manager are created on first use, so a request that does not
 * touch the database never connects.
 */
final class Persistence
{
    private ?Connection $connection = null;

    private ?EntityManagerInterface $entityManager = null;

    /**
     * @param string       $cacheDirectory    the cache directory of the current code generation (ADR 019)
     * @param list<string> $entityDirectories directories with the attribute-mapped entities of the features
     */
    public function __construct(
        private readonly DatabaseSettings $settings,
        private readonly string $cacheDirectory,
        private readonly bool $developmentMode,
        private readonly array $entityDirectories = [],
    ) {}

    public function connection(): Connection
    {
        return $this->connection ??= DriverManager::getConnection([
            'driver' => 'pdo_mysql',
            'host' => $this->settings->host,
            'port' => $this->settings->port,
            'dbname' => $this->settings->name,
            'user' => $this->settings->user,
            'password' => $this->settings->password,
            'charset' => 'utf8mb4',
        ]);
    }

    public function entityManager(): EntityManagerInterface
    {
        if (null === $this->entityManager) {
            // The development checkout changes its mapping all the time, so
            // it keeps the metadata in memory instead of the generation cache.
            $cache = $this->developmentMode
                ? new ArrayAdapter()
                : new PhpFilesAdapter('doctrine', 0, $this->cacheDirectory);
            $configuration = ORMSetup::createAttributeMetadataConfig(
                paths: $this->entityDirectories,
                isDevMode: $this->developmentMode,
                cache: $cache,
            );
            $configuration->enableNativeLazyObjects(true);
            $this->entityManager = new EntityManager($this->connection(), $configuration);
        }

        return $this->entityManager;
    }

    /**
     * Runs one SQL statement with positional parameters and returns the
     * number of affected rows. It is for core modules that need a few
     * plain statements, such as the Scheduler's lock and the expiry of
     * rows, without naming Doctrine (ADR 006).
     *
     * @param list<null|int|string> $parameters
     */
    public function executeStatement(string $sql, array $parameters = []): int
    {
        return (int) $this->connection()->executeStatement($sql, $parameters);
    }

    /**
     * The rows of one SQL query with positional parameters, as
     * executeStatement() runs statements.
     *
     * @param list<null|int|string> $parameters
     *
     * @return list<array<string, mixed>>
     */
    public function fetchAll(string $sql, array $parameters = []): array
    {
        return $this->connection()->fetchAllAssociative($sql, $parameters);
    }

    /**
     * Whether the database answers a trivial query.
     */
    public function isReachable(): bool
    {
        try {
            $this->connection()->executeQuery('SELECT 1')->fetchOne();

            return true;
        } catch (\Throwable) {
            return false;
        }
    }
}
