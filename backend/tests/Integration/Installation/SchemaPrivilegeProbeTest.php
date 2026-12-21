<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Installation;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Features\Installation\DataAccess\ConfiguredInstallationDatabase;
use Kcms\Features\Installation\DataAccess\SchemaPrivilegeProbe;
use Kcms\Features\Installation\Domain\Model\DatabaseConnection;
use Kcms\Features\Installation\Domain\Model\SchemaStep;
use Kcms\Features\Installation\Domain\Ports\TestPrivilegeMissing;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * The schema test of the setup's database step (ADR 025) against the
 * development database, with its own user and with one that has only data
 * rights.
 *
 * @internal
 *
 * @coversNothing
 */
final class SchemaPrivilegeProbeTest extends DatabaseTestCase
{
    private RestrictedDatabaseUser $restricted;

    protected function setUp(): void
    {
        parent::setUp();
        $this->restricted = new RestrictedDatabaseUser();
    }

    protected function tearDown(): void
    {
        $this->restricted->drop();
        $this->restricted->close();
        parent::tearDown();
    }

    public function testTheApplicationUserMayChangeTheSchema(): void
    {
        self::assertNull(new SchemaPrivilegeProbe()->run($this->persistence->connection()));

        self::assertSame([], $this->probeTables(), 'No probe table is left behind.');
    }

    public function testLeftoversOfAnAbortedTestAreReplaced(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('CREATE TABLE '.SchemaPrivilegeProbe::TABLE.' (id INT NOT NULL PRIMARY KEY) ENGINE=InnoDB');
        $connection->executeStatement('CREATE TABLE '.SchemaPrivilegeProbe::TABLE.'_child (id INT NOT NULL PRIMARY KEY, parent INT NOT NULL, FOREIGN KEY (parent) REFERENCES '.SchemaPrivilegeProbe::TABLE.' (id)) ENGINE=InnoDB');

        self::assertNull(new SchemaPrivilegeProbe()->run($connection));

        self::assertSame([], $this->probeTables());
    }

    public function testAUserWithOnlyDataRightsIsRefused(): void
    {
        $this->restricted->create();
        $database = new ConfiguredInstallationDatabase(
            new InstallationConfiguration(self::checkoutPaths(), new ConfigurationStore(self::checkoutPaths()->configDirectory())),
            new NullLogger(),
        );

        $connection = DatabaseConnection::parse(
            RestrictedDatabaseUser::host(),
            RestrictedDatabaseUser::port(),
            RestrictedDatabaseUser::database(),
            RestrictedDatabaseUser::USER,
            $this->restricted->password,
        );
        self::assertInstanceOf(DatabaseConnection::class, $connection);

        $failure = $database->test($connection);

        self::assertInstanceOf(TestPrivilegeMissing::class, $failure, 'The user connects, but the test fails.');
        self::assertSame(SchemaStep::CreateTables, $failure->step, $failure->serverMessage);
        self::assertSame([], $this->probeTables());
    }

    /**
     * @return list<string>
     */
    private function probeTables(): array
    {
        return array_values(array_filter(
            $this->persistence->connection()->createSchemaManager()->listTableNames(),
            static fn (string $table): bool => str_starts_with($table, SchemaPrivilegeProbe::TABLE),
        ));
    }
}
