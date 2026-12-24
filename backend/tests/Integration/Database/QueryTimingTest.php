<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Performance\PublicApi\RequestMeter;
use Kcms\Core\Performance\PublicApi\RequestStart;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;

/**
 * The query timing of the Database module (ADR 045) counts every
 * statement sent to the real database and adds up its time.
 *
 * @internal
 *
 * @coversNothing
 */
final class QueryTimingTest extends DatabaseTestCase
{
    private RequestMeter $meter;

    private Persistence $timed;

    protected function setUp(): void
    {
        parent::setUp();
        $this->meter = new RequestMeter(new SystemClock());
        $this->meter->start(new RequestStart(microtime(true)));
        $this->timed = new Persistence(
            ConfigurationFixtures::database(
                host: (string) getenv('DB_HOST'),
                port: (int) (getenv('DB_PORT') ?: '3306'),
                name: (string) getenv('DB_NAME'),
                user: (string) getenv('DB_USER'),
                password: (string) getenv('DB_PASSWORD'),
            ),
            sys_get_temp_dir(),
            developmentMode: true,
            queryTimer: $this->meter,
        );
    }

    protected function tearDown(): void
    {
        $this->timed->connection()->close();
        parent::tearDown();
    }

    public function testEveryKindOfStatementIsCounted(): void
    {
        $connection = $this->timed->connection();
        $connection->executeQuery('SELECT 1')->fetchOne();
        $connection->executeStatement('SET @query_timing_test = 1');
        self::assertSame([['answer' => 'forty-two']], $this->timed->fetchAll('SELECT ? AS answer', ['forty-two']));
        self::assertSame(0, $this->timed->executeStatement('SET @query_timing_test = ?', ['set']));
        $connection->executeQuery('SELECT SLEEP(0.05)')->fetchOne();

        $measurement = $this->meter->finish('page', 200);

        self::assertSame(5, $measurement->queries, 'A direct query, a direct statement, and three more.');
        self::assertGreaterThanOrEqual(50, $measurement->databaseMs, 'The sleep counts as database time.');
        self::assertLessThanOrEqual($measurement->durationMs, $measurement->databaseMs);
    }

    public function testARefusedStatementIsCountedToo(): void
    {
        self::assertInstanceOf(FetchAllFailure::class, $this->timed->fetchAll('SELECT * FROM query_timing_test_missing'));

        self::assertSame(1, $this->meter->finish('page', 200)->queries);
    }

    public function testAPersistenceWithoutTimerCountsNothing(): void
    {
        self::assertNotInstanceOf(FetchAllFailure::class, $this->persistence->fetchAll('SELECT 1'));

        self::assertSame(0, $this->meter->finish('page', 200)->queries);
    }
}
