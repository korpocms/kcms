<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Base of the tests that need the database of the Docker environment,
 * reached through the DB_* variables of the php service. Run them with
 * `docker compose run --rm php composer test:integration`.
 *
 * The tests share the development database instead of creating their own,
 * because the application's database user may not create databases. They
 * leave it as the setup flow would: core migrations applied, and nothing
 * else. Every other table and row they create is removed afterwards,
 * and removeLeftoverTestRows() clears what an interrupted run left.
 */
abstract class DatabaseTestCase extends TestCase
{
    /**
     * The tables with users and what belongs to them, parents first, and
     * the association, whose name would otherwise name every mail.
     */
    private const array ACCESS_TABLES = ['access_user', 'access_session', 'access_password_link', 'access_device', 'access_login_attempt', 'access_group_permission', 'registration_request', 'association'];

    /**
     * Prefix of the tables that hold the set-aside rows during a test.
     */
    private const string ASIDE_PREFIX = 'integration_aside_';

    private const string ACCESS_LOCK = 'kcms_integration_access_rows';

    private const string TEST_STATUS = 'test-status-of-new-members';

    protected Persistence $persistence;

    private bool $usesTestStatus = false;

    private bool $accessRowsAside = false;

    protected function setUp(): void
    {
        $host = getenv('DB_HOST');
        if (!is_string($host) || '' === $host) {
            self::fail('The integration tests need the database: run them with `docker compose run --rm php composer test:integration`.');
        }

        $this->persistence = new Persistence(
            ConfigurationFixtures::database(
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
        if ($this->usesTestStatus) {
            $this->persistence->connection()->executeStatement('DELETE FROM members_status WHERE id = ?', [self::TEST_STATUS]);
        }
        $this->persistence->connection()->close();
    }

    /**
     * The paths of this checkout, so its core migrations are found.
     */
    protected static function checkoutPaths(): InstallationPaths
    {
        return ConfigurationFixtures::paths(dirname(__DIR__, 4), sys_get_temp_dir().'/kcms-integration', InstallationPaths::DEVELOPMENT_RELEASE);
    }

    /**
     * Applies the core migrations of this checkout, as the setup does.
     */
    protected function migrateCore(): void
    {
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
    }

    /**
     * A status for the members the test creates, as every member needs
     * one. It is removed after the test, so delete those members first.
     */
    protected function testStatus(): string
    {
        $this->persistence->connection()->executeStatement('INSERT IGNORE INTO members_status (id, display_name, sort_order) VALUES (?, ?, 0)', [self::TEST_STATUS, 'Teststatus']);
        $this->usesTestStatus = true;

        return self::TEST_STATUS;
    }

    /**
     * Removes what an interrupted earlier run left behind of the dated
     * rows the tests create: semesters and events from the year 2100 on,
     * where only tests put them, the "test-semester-" semesters, and the
     * "-test-" positions the semester tests insert with fixed IDs. A
     * killed run skips tearDown(), and its rows would otherwise make every
     * later run fail, such as with a second newest semester.
     */
    protected function removeLeftoverTestRows(): void
    {
        $connection = $this->persistence->connection();
        $semesters = "SELECT id FROM semesters_semester WHERE starts_on >= '2100-01-01' OR id LIKE 'test-semester-%'";
        $positions = "SELECT id FROM semesters_position WHERE id LIKE '__-test-%'";
        $connection->executeStatement("DELETE FROM semesters_assignment WHERE semester_id IN ({$semesters}) OR position_id IN ({$positions})");
        $connection->executeStatement("DELETE FROM semesters_semester WHERE starts_on >= '2100-01-01' OR id LIKE 'test-semester-%'");
        $connection->executeStatement("DELETE FROM semesters_position WHERE id LIKE '__-test-%'");
        // Skipped and cancelled dates go with their event.
        $connection->executeStatement("DELETE FROM events_event WHERE starts_at >= '2100-01-01'");
    }

    protected function tableExists(string $table): bool
    {
        return $this->persistence->connection()->createSchemaManager()->tablesExist([$table]);
    }

    /**
     * Removes the users, sessions, login attempts, and the association of
     * the development database for the test and keeps them for
     * restoreAccessRows(), so a test starts as a new installation and the
     * developer's account survives.
     * The rows survive an interrupted run, and a second run at the same
     * time waits until this one has restored them.
     */
    protected function setAsideAccessRows(): void
    {
        $connection = $this->persistence->connection();
        // Without the lock, a parallel run would set aside the rows this run already emptied.
        $locked = $connection->fetchOne('SELECT GET_LOCK(?, 600)', [self::ACCESS_LOCK]);
        if (!is_numeric($locked) || 1 !== (int) $locked) {
            self::fail('Another integration test run kept the users set aside for 10 minutes.');
        }
        $this->accessRowsAside = true;
        foreach (self::ACCESS_TABLES as $table) {
            // A backup that already exists was left by an interrupted run: it holds
            // the developer's rows, and the table holds that run's test rows.
            if (!$this->tableExists(self::ASIDE_PREFIX.$table)) {
                $connection->executeStatement('CREATE TABLE '.self::ASIDE_PREFIX.$table.' AS SELECT * FROM '.$table);
            }
        }
        $this->deleteAccessRows();
    }

    /**
     * Removes the rows the test created and puts back those set aside.
     */
    protected function restoreAccessRows(): void
    {
        if (!$this->accessRowsAside) {
            return;
        }
        $this->deleteAccessRows();
        $connection = $this->persistence->connection();
        foreach (self::ACCESS_TABLES as $table) {
            $connection->executeStatement('INSERT INTO '.$table.' SELECT * FROM '.self::ASIDE_PREFIX.$table);
        }
        foreach (self::ACCESS_TABLES as $table) {
            $connection->executeStatement('DROP TABLE '.self::ASIDE_PREFIX.$table);
        }
        $connection->executeStatement('DO RELEASE_LOCK(?)', [self::ACCESS_LOCK]);
        $this->accessRowsAside = false;
    }

    private function deleteAccessRows(): void
    {
        $connection = $this->persistence->connection();
        foreach (array_reverse(self::ACCESS_TABLES) as $table) {
            $connection->executeStatement('DELETE FROM '.$table);
        }
    }
}
