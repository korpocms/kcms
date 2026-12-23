<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Performance;

use Kcms\Core\Database\PublicApi\DatabaseLogReader;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\DatabasePerformanceStore;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\CheckMarker;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Core\Performance\PublicApi\RequestMeasurement;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\System\Domain\PublicApi\PerformanceCheckJob;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;

/**
 * The production check of ADR 045 in the real database: the store reads
 * the aggregates back, keeps peaks and the checked-hour marker, and the
 * job judges an hour from its rows and its request log entries.
 *
 * @internal
 *
 * @coversNothing
 */
final class PerformanceCheckTest extends DatabaseTestCase
{
    /** 2100-01-02 10:00:00 UTC, an hour no real request has. */
    private const string HOUR = '2100-01-02 10:00:00';

    private string $operation;

    private string $correlation;

    /** @var list<array<string, mixed>> */
    private array $checkRows = [];

    private DatabasePerformanceStore $store;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->operation = 'test:'.bin2hex(random_bytes(6));
        $this->correlation = bin2hex(random_bytes(16));
        $connection = $this->persistence->connection();
        $this->checkRows = $connection->fetchAllAssociative('SELECT * FROM performance_check');
        $connection->executeStatement('DELETE FROM performance_check');
        $this->store = new DatabasePerformanceStore($this->persistence, 90);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->delete(DatabasePerformanceStore::HOURLY_TABLE, ['operation' => $this->operation]);
        $connection->delete(DatabasePerformanceStore::PEAK_TABLE, ['hour' => self::HOUR]);
        $connection->delete(DatabaseLogSink::TABLE, ['correlation' => $this->correlation]);
        $connection->executeStatement('DELETE FROM performance_check');
        foreach ($this->checkRows as $row) {
            $connection->insert('performance_check', $row);
        }
        parent::tearDown();
    }

    public function testTheAggregatesOfARangeAreReadBack(): void
    {
        $hourMs = self::time(self::HOUR)->getTimestamp() * 1000;
        self::assertNull($this->store->add(new RequestMeasurement($this->operation, 200, $hourMs + 10, 20, 5, 3, 4096)));
        self::assertNull($this->store->add(new RequestMeasurement($this->operation, 503, $hourMs + 20, 1500, 700, 9, 2048)));
        self::assertNull($this->store->add(new RequestMeasurement($this->operation, 200, $hourMs + 3_600_000, 40, 1, 1, 1024)));

        $hours = $this->store->hours(self::time(self::HOUR), self::time(self::HOUR)->modify('+1 hour'));

        self::assertIsArray($hours);
        $mine = array_values(array_filter($hours, fn (HourlyAggregate $aggregate): bool => $this->operation === $aggregate->operation));
        self::assertEquals([new HourlyAggregate(
            self::time(self::HOUR),
            $this->operation,
            2,
            1,
            0,
            0,
            1,
            1520,
            1500,
            [1, 0, 0, 0, 0, 0, 0, 1, 0, 0],
            705,
            12,
            4096,
        )], $mine, 'The request of the next hour lies outside the range.');
    }

    public function testPeaksAreStoredPerHour(): void
    {
        self::assertNull($this->store->savePeak(self::time(self::HOUR), 3));
        self::assertNull($this->store->savePeak(self::time(self::HOUR), 4));

        self::assertSame([self::HOUR => 4], $this->store->peaks(self::time(self::HOUR), self::time(self::HOUR)->modify('+1 hour')));
        self::assertSame([], $this->store->peaks(self::time(self::HOUR)->modify('+1 hour'), self::time(self::HOUR)->modify('+2 hours')));
        self::assertSame(
            '2100-04-02 10:00:00',
            $this->persistence->connection()->fetchOne('SELECT expires_at FROM performance_peak WHERE hour = ?', [self::HOUR]),
        );
    }

    public function testTheMarkerMovesForward(): void
    {
        self::assertEquals(new CheckMarker(null), $this->store->checkedUntil());

        self::assertNull($this->store->markChecked(self::time(self::HOUR)));
        self::assertNull($this->store->markChecked(self::time(self::HOUR)->modify('+1 hour')));

        self::assertEquals(new CheckMarker(self::time('2100-01-02 11:00:00')), $this->store->checkedUntil());
        self::assertEquals(1, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM performance_check'));
    }

    public function testTheJobJudgesAnHourFromItsRowsAndItsRequestLogEntries(): void
    {
        $hourMs = self::time(self::HOUR)->getTimestamp() * 1000;
        for ($i = 0; $i < 5; ++$i) {
            // Five requests of 1.5 s, started 1 s apart: two run at once.
            $measurement = new RequestMeasurement($this->operation, 200, $hourMs + 60_000 + $i * 1_000, 1_500, 10, 2, 1024);
            self::assertNull($this->store->add($measurement));
            $this->writeRequestEntry($measurement);
        }
        self::assertNull($this->store->markChecked(self::time(self::HOUR)->modify('-1 hour')));
        $clock = new FrozenClock(self::time('2100-01-02 11:10:00'));
        $logger = new RecordingLogger();
        $job = new PerformanceCheckJob(
            $this->store,
            $this->store,
            new DatabaseLogReader($this->persistence),
            static fn (string $operation): Budget => Budget::default(),
            $clock,
            $logger,
        );

        self::assertSame(JobResult::Done, $job->run(TimeBudget::of($clock, 20)));

        self::assertSame([self::HOUR => 2], $this->store->peaks(self::time(self::HOUR), self::time(self::HOUR)->modify('+1 hour')));
        self::assertEquals(new CheckMarker(self::time(self::HOUR)), $this->store->checkedUntil());
        self::assertSame(['Operation over budget'], $logger->messages());
        self::assertSame(['operation' => $this->operation, 'budgetMs' => 1000, 'requests' => 5], array_intersect_key(
            $logger->records[0]['context'],
            ['operation' => true, 'budgetMs' => true, 'requests' => true],
        ));
    }

    private function writeRequestEntry(RequestMeasurement $measurement): void
    {
        $end = intdiv($measurement->startedAtMs + $measurement->durationMs, 1000);
        $this->persistence->connection()->insert(DatabaseLogSink::TABLE, [
            'time' => gmdate('Y-m-d H:i:s', $end),
            'level' => 'warning',
            'channel' => 'request',
            'message' => 'Request handled',
            'context' => json_encode(['operation' => $measurement->operation, ...$measurement->logContext()], JSON_THROW_ON_ERROR),
            'correlation' => $this->correlation,
            'expires_at' => gmdate('Y-m-d H:i:s', $end + 86_400),
        ]);
    }

    private static function time(string $utc): \DateTimeImmutable
    {
        return new \DateTimeImmutable($utc, new \DateTimeZone('UTC'));
    }
}
