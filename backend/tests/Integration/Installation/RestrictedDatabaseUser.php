<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Installation;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use PHPUnit\Framework\Assert;

/**
 * A database user of the development database with only data rights, as
 * some shared hosts hand out: it may read and write rows, but not create,
 * alter, or drop tables. Root creates it through DB_ROOT_PASSWORD.
 */
final readonly class RestrictedDatabaseUser
{
    public const string USER = 'kcms_no_ddl';

    public string $password;

    private Persistence $root;

    public function __construct()
    {
        $rootPassword = getenv('DB_ROOT_PASSWORD');
        if (!is_string($rootPassword) || '' === $rootPassword) {
            Assert::fail('The test needs DB_ROOT_PASSWORD to create a database user: run it with `docker compose run --rm php composer test:integration`.');
        }
        $this->root = new Persistence(
            ConfigurationFixtures::database(self::host(), self::port(), self::database(), 'root', $rootPassword),
            sys_get_temp_dir(),
            developmentMode: true,
        );
        $this->password = bin2hex(random_bytes(16));
    }

    public static function host(): string
    {
        return (string) getenv('DB_HOST');
    }

    public static function port(): int
    {
        return (int) (getenv('DB_PORT') ?: '3306');
    }

    public static function database(): string
    {
        return (string) getenv('DB_NAME');
    }

    /**
     * Creates the user, replacing one an aborted test left behind.
     */
    public function create(): void
    {
        $connection = $this->root->connection();
        $this->drop();
        $connection->executeStatement(sprintf("CREATE USER '%s'@'%%' IDENTIFIED BY %s", self::USER, $connection->quote($this->password)));
        $connection->executeStatement(sprintf("GRANT SELECT, INSERT, UPDATE, DELETE ON `%s`.* TO '%s'@'%%'", self::database(), self::USER));
    }

    public function drop(): void
    {
        $this->root->connection()->executeStatement(sprintf("DROP USER IF EXISTS '%s'@'%%'", self::USER));
    }

    public function close(): void
    {
        $this->root->connection()->close();
    }
}
