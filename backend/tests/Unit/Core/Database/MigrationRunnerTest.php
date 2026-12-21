<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Database;

use Kcms\Core\Database\PublicApi\MigrateFailure;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\PendingMigrationsFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class MigrationRunnerTest extends TestCase
{
    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        // Nothing listens on port 1, so connecting is refused at once.
        $persistence = new Persistence(ConfigurationFixtures::database('127.0.0.1', 1, 'kcms', 'kcms', 'secret'), sys_get_temp_dir(), developmentMode: true);
        $runner = new MigrationRunner($persistence, new NullLogger());
        $set = new MigrationSet('core_migrations', MigrationSet::CORE_NAMESPACE, dirname(__DIR__, 4).'/migrations/Core');

        self::assertSame(PendingMigrationsFailure::DatabaseFailed, $runner->pending($set));
        self::assertSame(MigrateFailure::DatabaseFailed, $runner->migrate($set));
    }

    public function testAnInvalidHistoryTableIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        new MigrationSet('Core Migrations', MigrationSet::CORE_NAMESPACE, sys_get_temp_dir());
    }

    public function testAnInvalidNamespaceIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        new MigrationSet('core_migrations', 'Kcms\Migrations\\', sys_get_temp_dir());
    }
}
