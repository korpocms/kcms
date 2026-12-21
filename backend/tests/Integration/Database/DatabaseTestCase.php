<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Configuration\PublicApi\DatabaseSettings;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\Persistence;
use PHPUnit\Framework\TestCase;

/**
 * Base of the tests that need the database of the Docker environment,
 * reached through the DB_* variables of the php service. Run them with
 * `docker compose run --rm php composer test:integration`.
 *
 * The tests share the development database instead of creating their own,
 * because the application's database user may not create databases. They
 * leave it as the setup flow would: core migrations applied, and nothing
 * else. Every other table and row they create is removed afterwards.
 */
abstract class DatabaseTestCase extends TestCase
{
    /**
     * The tables with users and what belongs to them, parents first. Roles
     * come from the migrations and stay.
     */
    private const array ACCESS_TABLES = ['access_user', 'access_session', 'access_login_attempt', 'access_group_permission', 'registration_request'];

    protected Persistence $persistence;

    /** @var array<string, list<array<string, mixed>>> */
    private array $accessRows = [];

    protected function setUp(): void
    {
        $host = getenv('DB_HOST');
        if (!is_string($host) || '' === $host) {
            self::fail('The integration tests need the database: run them with `docker compose run --rm php composer test:integration`.');
        }

        $this->persistence = new Persistence(
            new DatabaseSettings(
                host: $host,
                port: (int) (getenv('DB_PORT') ?: '3306'),
                name: (string) getenv('DB_NAME'),
                user: (string) getenv('DB_USER'),
                password: (string) getenv('DB_PASSWORD'),
            ),
            sys_get_temp_dir(),
            developmentMode: true,
        );
    }

    protected function tearDown(): void
    {
        $this->persistence->connection()->close();
    }

    /**
     * The paths of this checkout, so its core migrations are found.
     */
    protected static function checkoutPaths(): InstallationPaths
    {
        return new InstallationPaths(dirname(__DIR__, 4), sys_get_temp_dir().'/kcms-integration', InstallationPaths::DEVELOPMENT_RELEASE);
    }

    protected function tableExists(string $table): bool
    {
        return $this->persistence->connection()->createSchemaManager()->tablesExist([$table]);
    }

    /**
     * Removes the users, sessions, and login attempts of the development
     * database for the test and keeps them for restoreAccessRows(), so a
     * test can start without users and the developer's account survives.
     */
    protected function setAsideAccessRows(): void
    {
        $connection = $this->persistence->connection();
        $this->accessRows = [];
        foreach (self::ACCESS_TABLES as $table) {
            $this->accessRows[$table] = $connection->fetchAllAssociative('SELECT * FROM '.$table);
        }
        $this->deleteAccessRows();
    }

    /**
     * Removes the rows the test created and puts back those set aside.
     */
    protected function restoreAccessRows(): void
    {
        $this->deleteAccessRows();
        $connection = $this->persistence->connection();
        foreach ($this->accessRows as $table => $rows) {
            foreach ($rows as $row) {
                $connection->insert($table, $row);
            }
        }
        $this->accessRows = [];
    }

    private function deleteAccessRows(): void
    {
        $connection = $this->persistence->connection();
        foreach (array_reverse(self::ACCESS_TABLES) as $table) {
            $connection->executeStatement('DELETE FROM '.$table);
        }
    }
}
