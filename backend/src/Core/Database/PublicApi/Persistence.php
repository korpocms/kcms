<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Doctrine\DBAL\Configuration;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\DriverManager;
use Doctrine\DBAL\Exception as DbalException;
use Doctrine\DBAL\Exception\DriverException;
use Doctrine\ORM\EntityManager;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\ORMSetup;
use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Database\Internal\QueryTimingMiddleware;
use Kcms\Core\Performance\PublicApi\QueryTimer;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Cache\Adapter\PhpFilesAdapter;
use Symfony\Component\Cache\Exception\InvalidArgumentException as CacheArgumentException;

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
     * @param ?QueryTimer  $queryTimer        receives the duration of every statement (ADR 045); none if null
     */
    public function __construct(
        private readonly DatabaseSettings $settings,
        private readonly string $cacheDirectory,
        private readonly bool $developmentMode,
        private readonly array $entityDirectories = [],
        private readonly ?QueryTimer $queryTimer = null,
    ) {}

    /**
     * The DBAL connection. It connects on its first query, so the errors of
     * connecting come from the calls on it.
     */
    public function connection(): Connection
    {
        if (null === $this->connection) {
            try {
                $this->connection = DriverManager::getConnection([
                    'driver' => 'pdo_mysql',
                    'host' => $this->settings->host,
                    'port' => $this->settings->port,
                    'dbname' => $this->settings->name,
                    'user' => $this->settings->user,
                    'password' => $this->settings->password,
                    'charset' => 'utf8mb4',
                ], $this->dbalConfiguration());
            } catch (DbalException $e) {
                throw new Unrecoverable('pdo_mysql is a driver DBAL knows', $e);
            }
        }

        return $this->connection;
    }

    #[\NoDiscard]
    public function entityManager(): EntityManagerFailure|EntityManagerInterface
    {
        if (null === $this->entityManager) {
            // The development checkout changes its mapping all the time, so
            // it keeps the metadata in memory instead of the generation cache.
            try {
                $cache = $this->developmentMode
                    ? new ArrayAdapter()
                    : new PhpFilesAdapter('doctrine', 0, $this->cacheDirectory);
            } catch (CacheArgumentException) {
                // The namespace is fixed, so only the directory can be refused: its path is too long for Windows.
                return EntityManagerFailure::CacheDirectoryUnusable;
            }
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
    #[\NoDiscard]
    public function executeStatement(string $sql, array $parameters = []): ExecuteStatementFailure|int
    {
        try {
            return (int) $this->connection()->executeStatement($sql, $parameters);
        } catch (DbalException $e) {
            return new ExecuteStatementFailure(self::sqlState($e), $e->getCode());
        }
    }

    /**
     * The rows of one SQL query with positional parameters, as
     * executeStatement() runs statements.
     *
     * @param list<null|int|string> $parameters
     *
     * @return FetchAllFailure|list<array<string, mixed>>
     */
    #[\NoDiscard]
    public function fetchAll(string $sql, array $parameters = []): array|FetchAllFailure
    {
        try {
            return $this->connection()->fetchAllAssociative($sql, $parameters);
        } catch (DbalException $e) {
            return new FetchAllFailure(self::sqlState($e), $e->getCode());
        }
    }

    /**
     * Whether the database answers a trivial query.
     */
    public function isReachable(): bool
    {
        try {
            $this->connection()->executeQuery('SELECT 1')->fetchOne();

            return true;
        } catch (DbalException) {
            return false;
        }
    }

    private function dbalConfiguration(): ?Configuration
    {
        return null === $this->queryTimer
            ? null
            : new Configuration()->setMiddlewares([new QueryTimingMiddleware($this->queryTimer)]);
    }

    private static function sqlState(DbalException $error): ?string
    {
        return $error instanceof DriverException ? $error->getSQLState() : null;
    }
}
