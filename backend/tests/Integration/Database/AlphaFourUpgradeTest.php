<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Doctrine\Migrations\Configuration\Configuration;
use Doctrine\Migrations\Configuration\Connection\ExistingConnection;
use Doctrine\Migrations\Configuration\Migration\ExistingConfiguration;
use Doctrine\Migrations\DependencyFactory;
use Doctrine\Migrations\Metadata\Storage\TableMetadataStorageConfiguration;
use Doctrine\Migrations\MigratorConfiguration;
use Doctrine\Migrations\Version\Direction;
use Doctrine\Migrations\Version\Version;
use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * An installation of release v0.1.0-alpha.4 with its data, upgraded by the
 * core migrations of this checkout (ADR 007). It runs in a database of its
 * own, which root creates and drops, so the development database stays
 * untouched.
 *
 * @internal
 *
 * @coversNothing
 */
final class AlphaFourUpgradeTest extends DatabaseTestCase
{
    /** The core migrations that shipped in v0.1.0-alpha.4. */
    private const array ALPHA_4_VERSIONS = [
        'Version20261221000000',
        'Version20261221100000',
        'Version20261221200000',
        'Version20261221300000',
        'Version20261222000000',
        'Version20261223000000',
    ];

    private const string ADMIN = '00000000-0000-4000-8000-000000000001';

    private const string MEMBER = '00000000-0000-4000-8000-000000000002';

    private const string BLOCKED = '00000000-0000-4000-8000-000000000003';

    private const string PASSWORD = 'correct horse battery staple';

    private Persistence $root;

    private string $database;

    private string $dataDirectory;

    private Persistence $upgraded;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $rootPassword = getenv('DB_ROOT_PASSWORD');
        if (!is_string($rootPassword) || '' === $rootPassword) {
            self::fail('The test needs DB_ROOT_PASSWORD to create a database: run it with `docker compose run --rm php composer test:integration`.');
        }
        $this->root = new Persistence(ConfigurationFixtures::database(self::env('DB_HOST'), self::port(), self::env('DB_NAME'), 'root', $rootPassword), sys_get_temp_dir(), developmentMode: true);
        $this->database = 'kcms_test_upgrade_'.bin2hex(random_bytes(4));
        $this->root->connection()->executeStatement('CREATE DATABASE `'.$this->database.'`');
        $this->root->connection()->executeStatement(sprintf("GRANT ALL ON `%s`.* TO '%s'@'%%'", $this->database, self::env('DB_USER')));

        $this->upgraded = new Persistence(
            ConfigurationFixtures::database(self::env('DB_HOST'), self::port(), $this->database, self::env('DB_USER'), self::env('DB_PASSWORD')),
            sys_get_temp_dir(),
            developmentMode: true,
        );
        $this->dataDirectory = sys_get_temp_dir().'/kcms-upgrade-'.bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        $this->upgraded->connection()->close();
        $this->root->connection()->executeStatement('DROP DATABASE IF EXISTS `'.$this->database.'`');
        $this->root->connection()->close();
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAnAlphaFourInstallationKeepsItsAdministratorAndBlockedUsers(): void
    {
        $core = MigrationSet::core(self::checkoutPaths());
        $this->migrateToAlphaFour($core);
        $this->insertAlphaFourData();

        self::assertIsList(new MigrationRunner($this->upgraded, new NullLogger())->migrate($core));

        $connection = $this->upgraded->connection();
        $users = $connection->fetchAllAssociativeIndexed('SELECT id, created_at, admin_at, blocked_at FROM access_user');
        self::assertSame($users[self::ADMIN]['created_at'], $users[self::ADMIN]['admin_at']);
        self::assertNull($users[self::MEMBER]['admin_at']);
        self::assertNull($users[self::BLOCKED]['admin_at']);
        self::assertNull($users[self::ADMIN]['blocked_at']);
        self::assertNull($users[self::MEMBER]['blocked_at']);
        self::assertNotNull($users[self::BLOCKED]['blocked_at']);
        foreach (['access_role', 'access_role_permission', 'access_user_role'] as $table) {
            self::assertFalse($connection->createSchemaManager()->tablesExist([$table]), $table);
        }

        $login = $this->login('anna@verein.example');
        self::assertSame(200, $login['status']);
        self::assertIsArray($login['body']['permissions']);
        self::assertContains('access.users.manage', $login['body']['permissions']);
        self::assertSame(422, $this->login('carl@verein.example')['status']);
    }

    private function migrateToAlphaFour(MigrationSet $core): void
    {
        $storage = new TableMetadataStorageConfiguration();
        $storage->setTableName($core->historyTable);
        $configuration = new Configuration();
        $configuration->addMigrationsDirectory($core->namespace, $core->directory);
        $configuration->setMetadataStorageConfiguration($storage);
        $configuration->setTransactional(false);
        $dependencies = DependencyFactory::fromConnection(new ExistingConfiguration($configuration), new ExistingConnection($this->upgraded->connection()));
        $dependencies->getMetadataStorage()->ensureInitialized();

        $versions = array_map(static fn (string $class): Version => new Version($core->namespace.'\\'.$class), self::ALPHA_4_VERSIONS);
        $plan = $dependencies->getMigrationPlanCalculator()->getPlanForVersions($versions, Direction::UP);
        $dependencies->getMigrator()->migrate($plan, new MigratorConfiguration());
    }

    private function insertAlphaFourData(): void
    {
        $connection = $this->upgraded->connection();
        $hash = password_hash(self::PASSWORD, PASSWORD_DEFAULT);
        foreach ([[self::ADMIN, 'anna', 0], [self::MEMBER, 'bert', 0], [self::BLOCKED, 'carl', 1]] as [$id, $name, $blocked]) {
            $connection->executeStatement(
                'INSERT INTO access_user (id, email, display_name, password_hash, blocked, created_at) VALUES (?, ?, ?, ?, ?, ?)',
                [$id, $name.'@verein.example', ucfirst($name), $hash, $blocked, '2026-12-01 10:00:00'],
            );
        }
        $connection->executeStatement("INSERT INTO access_user_role (user_id, role_id) SELECT ?, id FROM access_role WHERE builtin = 'administrator'", [self::ADMIN]);
    }

    /**
     * @return array{status: int, body: array<mixed>}
     */
    private function login(string $email): array
    {
        // A finished setup (ADR 025): only then are the Access operations routed.
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            ['DB_NAME' => $this->database] + array_filter(getenv(), is_string(...)),
        );
        self::assertInstanceOf(Kernel::class, $kernel);
        $this->kernels[] = $kernel;
        $body = json_encode(['email' => $email, 'password' => self::PASSWORD], JSON_THROW_ON_ERROR);
        $response = $kernel->respondToApi(new Request('POST', '/api/v1/access.login', ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'], $body, remoteAddress: '192.0.2.10'));
        $decoded = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($decoded);

        return ['status' => $response->status, 'body' => $decoded];
    }

    private static function env(string $name): string
    {
        return (string) getenv($name);
    }

    private static function port(): int
    {
        return (int) (getenv('DB_PORT') ?: '3306');
    }
}
