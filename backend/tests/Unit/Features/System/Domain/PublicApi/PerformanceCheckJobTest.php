<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Domain\PublicApi;

use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\Histogram;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Core\Performance\PublicApi\ReadAggregatesFailure;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\RunJobFailure;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\System\Domain\PublicApi\PerformanceCheckJob;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\System\Fakes\InMemoryPerformanceStore;
use Kcms\Tests\Unit\Features\System\Fakes\InMemoryRequestLog;
use PHPUnit\Framework\TestCase;

/**
 * The production check of ADR 045 with the figures in memory.
 *
 * @internal
 *
 * @coversNothing
 */
final class PerformanceCheckJobTest extends TestCase
{
    private FrozenClock $clock;

    private InMemoryPerformanceStore $store;

    private InMemoryRequestLog $log;

    private RecordingLogger $logger;

    protected function setUp(): void
    {
        $this->clock = new FrozenClock(self::time('2026-12-23 12:10:00'));
        $this->store = new InMemoryPerformanceStore();
        $this->log = new InMemoryRequestLog();
        $this->logger = new RecordingLogger();
    }

    public function testWithoutAMarkerOnlyTheHourBeforeTheCurrentOneIsChecked(): void
    {
        $this->store->aggregates = [
            self::aggregate('2026-12-23 10:00:00', 'page', 10, 3000),
            self::aggregate('2026-12-23 11:00:00', 'page', 10, 20),
        ];

        self::assertSame(JobResult::Done, $this->check());

        self::assertSame(['2026-12-23 11:00:00'], $this->store->hoursRead);
        self::assertEquals(self::time('2026-12-23 11:00:00'), $this->store->checkedUntil);
        self::assertSame([], $this->logger->records, 'The slow hour before the first run is not judged.');
    }

    public function testAnHourIsCompleteFiveMinutesAfterItsEnd(): void
    {
        $this->clock->now = self::time('2026-12-23 12:04:59');

        self::assertSame(JobResult::Done, $this->check());

        self::assertSame([], $this->store->hoursRead);
        self::assertNull($this->store->checkedUntil);

        $this->clock->now = self::time('2026-12-23 12:05:00');
        self::assertSame(JobResult::Done, $this->check());
        self::assertSame(['2026-12-23 11:00:00'], $this->store->hoursRead);
    }

    public function testALateRunCatchesUpOldestFirstAndChecksNoHourTwice(): void
    {
        $this->store->checkedUntil = self::time('2026-12-23 08:00:00');

        self::assertSame(JobResult::Done, $this->check());
        self::assertSame(JobResult::Done, $this->check());

        self::assertSame(['2026-12-23 09:00:00', '2026-12-23 10:00:00', '2026-12-23 11:00:00'], $this->store->hoursRead);
        self::assertEquals(self::time('2026-12-23 11:00:00'), $this->store->checkedUntil);
    }

    public function testARunStoppedByItsBudgetContinuesFromTheMarker(): void
    {
        $this->store->checkedUntil = self::time('2026-12-23 07:00:00');
        $this->store->onRead = fn () => $this->clock->advance(1);

        self::assertSame(JobResult::MoreWork, $this->check(seconds: 2));
        self::assertSame(['2026-12-23 08:00:00', '2026-12-23 09:00:00'], $this->store->hoursRead);
        self::assertEquals(self::time('2026-12-23 09:00:00'), $this->store->checkedUntil);

        self::assertSame(JobResult::Done, $this->check(seconds: 20));
        self::assertSame(['2026-12-23 08:00:00', '2026-12-23 09:00:00', '2026-12-23 10:00:00', '2026-12-23 11:00:00'], $this->store->hoursRead);
    }

    public function testAnOperationOverItsBudgetGetsOneWarning(): void
    {
        $slow = self::aggregate('2026-12-23 11:00:00', 'v1/omnisearch.query', 5, 400);
        $this->store->aggregates = [
            $slow,
            self::aggregate('2026-12-23 11:00:00', 'v1/members.list', 20, 120),
            self::aggregate('2026-12-23 11:00:00', 'page', 4, 3000),
            self::aggregate('2026-12-23 11:00:00', 'feed', 50, 9000),
        ];

        self::assertSame(JobResult::Done, $this->check());

        self::assertSame([[
            'level' => 'warning',
            'message' => 'Operation over budget',
            'context' => [
                'operation' => 'v1/omnisearch.query',
                'hour' => '2026-12-23T11:00:00+00:00',
                'p95Ms' => $slow->p95(),
                'budgetMs' => 300,
                'requests' => 5,
            ],
        ]], $this->logger->records, 'Fewer than 5 requests and operations without a budget are not judged.');
    }

    public function testThePeakOfParallelRequestsIsStoredFromTheRequestLog(): void
    {
        $this->store->aggregates = [self::aggregate('2026-12-23 11:00:00', 'page', 3, 20)];
        $hourMs = self::time('2026-12-23 11:00:00')->getTimestamp() * 1000;
        // Three requests overlap only before the hour, two inside it.
        $this->log->add(['startedAt' => $hourMs - 2_000, 'durationMs' => 1_000]);
        $this->log->add(['startedAt' => $hourMs - 1_500, 'durationMs' => 1_000]);
        $this->log->add(['startedAt' => $hourMs - 1_200, 'durationMs' => 1_500]);
        $this->log->add(['startedAt' => $hourMs + 100, 'durationMs' => 50]);
        $this->log->add(['operation' => 'page'], self::time('2026-12-23 11:30:00'));
        // Enough entries for a second page, one after the other.
        for ($i = 0; $i < 1_000; ++$i) {
            $this->log->add(['startedAt' => $hourMs + 60_000 + $i * 100, 'durationMs' => 100]);
        }

        self::assertSame(JobResult::Done, $this->check());

        self::assertSame(['2026-12-23 11:00:00' => 2], $this->store->peaks);
        self::assertCount(2, $this->log->queries);
        self::assertSame('request', $this->log->queries[0]->channel);
        self::assertEquals(self::time('2026-12-23 10:55:00'), $this->log->queries[0]->from);
        self::assertEquals(self::time('2026-12-23 12:05:00'), $this->log->queries[0]->to);
    }

    public function testAnHourWithoutRequestsOnlyMovesTheMarker(): void
    {
        $this->store->checkedUntil = self::time('2026-12-23 09:00:00');
        $this->store->aggregates = [self::aggregate('2026-12-23 11:00:00', 'page', 1, 20)];

        self::assertSame(JobResult::Done, $this->check());

        self::assertSame(['2026-12-23 11:00:00' => 0], $this->store->peaks);
        self::assertCount(1, $this->log->queries, 'Only the hour with requests reads the log.');
        self::assertEquals(self::time('2026-12-23 11:00:00'), $this->store->checkedUntil);
    }

    public function testAFailureKeepsTheMarker(): void
    {
        $this->store->checkedUntil = self::time('2026-12-23 09:00:00');
        $this->store->readFailure = ReadAggregatesFailure::StoreUnreachable;

        self::assertSame(RunJobFailure::Failed, $this->check());

        self::assertEquals(self::time('2026-12-23 09:00:00'), $this->store->checkedUntil);
        self::assertSame(['Performance check failed'], $this->logger->messages());
    }

    private function check(float $seconds = 20): JobResult|RunJobFailure
    {
        $job = new PerformanceCheckJob(
            $this->store,
            $this->store,
            $this->log,
            static fn (string $operation): Budget => match ($operation) {
                'feed' => Budget::none(),
                'v1/omnisearch.query' => Budget::of(300),
                default => Budget::default(),
            },
            $this->clock,
            $this->logger,
        );

        return $job->run(TimeBudget::of($this->clock, $seconds));
    }

    private static function time(string $utc): \DateTimeImmutable
    {
        return new \DateTimeImmutable($utc, new \DateTimeZone('UTC'));
    }

    /**
     * The aggregate of requests that all took the same time.
     */
    private static function aggregate(string $hour, string $operation, int $requests, int $durationMs): HourlyAggregate
    {
        $bucket = Histogram::bucketOf($durationMs);
        $buckets = array_map(static fn (int $index): int => $bucket === $index ? $requests : 0, range(0, Histogram::BUCKETS - 1));

        return new HourlyAggregate(
            hour: self::time($hour),
            operation: $operation,
            requests: $requests,
            status2xx: $requests,
            status3xx: 0,
            status4xx: 0,
            status5xx: 0,
            durationSumMs: $requests * $durationMs,
            durationMaxMs: $durationMs,
            buckets: $buckets,
            databaseSumMs: 0,
            queriesSum: 0,
            memoryMaxKb: 0,
        );
    }
}
