<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Domain\Internal;

use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\Histogram;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Features\System\Domain\Internal\HealthReportBuilder;
use Kcms\Features\System\Domain\Model\CheckKind;
use Kcms\Features\System\Domain\Model\CheckRow;
use Kcms\Features\System\Domain\Model\CheckRun;
use Kcms\Features\System\Domain\Model\HealthFigures;
use PHPUnit\Framework\TestCase;

/**
 * The figures of the Health page of ADR 045 from hourly aggregates.
 *
 * @internal
 *
 * @coversNothing
 */
final class HealthReportBuilderTest extends TestCase
{
    public function testTheTotalsSumTheOperationsOfEachHour(): void
    {
        $figures = self::build([
            self::row('10:00', 'page', [20 => 4], status5xx: 1),
            self::row('10:00', 'v1/system.info.get', [40 => 2, 400 => 1]),
            self::row('12:00', 'page', [20 => 1]),
        ], ['2026-12-23 10:00:00' => 3]);

        self::assertCount(2, $figures->totals);
        [$ten, $twelve] = $figures->totals;
        self::assertSame('2026-12-23 10:00', $ten->hour->format('Y-m-d H:i'));
        self::assertSame(7, $ten->requests);
        self::assertSame([6, 0, 0, 1], [$ten->status2xx, $ten->status3xx, $ten->status4xx, $ten->status5xx]);
        self::assertSame([4, 2, 0, 0, 0, 1, 0, 0, 0, 0], $ten->buckets);
        self::assertSame(4 * 20 + 2 * 40 + 400, $ten->durationSumMs);
        self::assertSame(3, $ten->parallelPeak);
        self::assertSame(1, $twelve->requests);
        self::assertNull($twelve->parallelPeak, 'An hour that is not checked yet has no peak.');
    }

    public function testOperationsAreSortedByRequestsWithPercentilesOfTheWholeRange(): void
    {
        $figures = self::build([
            self::row('10:00', 'v1/omnisearch.query', [80 => 10], databaseMs: 30, queries: 2),
            self::row('11:00', 'v1/omnisearch.query', [80 => 9, 1500 => 1], databaseMs: 30, queries: 3),
            self::row('11:00', 'page', [20 => 3]),
        ]);

        self::assertSame(['v1/omnisearch.query', 'page'], array_map(static fn ($operation): string => $operation->key, $figures->operations));
        $search = $figures->operations[0];
        self::assertSame(300, $search->budgetMs);
        self::assertSame(20, $search->requests);
        self::assertSame(0, $search->serverErrors);
        self::assertSame(76, $search->p50Ms, 'The median lies in the bucket up to 100 ms.');
        self::assertSame(100, $search->p95Ms, 'One of 20 requests above it keeps the p95 at the top of that bucket.');
        self::assertSame(1500, $search->maxMs);
        self::assertSame(30, $search->databaseAvgMs);
        self::assertSame(121, $search->phpAvgMs, 'The total of 3,020 ms less 600 ms in the database, per request.');
        self::assertSame(2.5, $search->queriesAvg);
        self::assertSame([[10, 80], [10, 1500]], array_map(static fn ($hour): array => [$hour->requests, $hour->p95Ms], $search->hours));
        self::assertNull(self::build([self::row('10:00', 'content:files', [20 => 1])])->operations[0]->budgetMs);
    }

    public function testTheServerErrorCheckJudgesHoursWithFiveRequestsAndMergesNeighbours(): void
    {
        $figures = self::build([
            self::row('08:00', 'page', [20 => 200]),
            self::row('09:00', 'page', [20 => 200], status5xx: 1),
            self::row('10:00', 'page', [20 => 100], status5xx: 1),
            self::row('11:00', 'page', [20 => 4], status5xx: 4),
            self::row('12:00', 'page', [20 => 5]),
        ]);

        self::assertEquals(new CheckRow(CheckKind::ServerErrors, null, [
            self::checkRun('08:00', '10:00', true),
            self::checkRun('10:00', '11:00', false),
            self::checkRun('12:00', '13:00', true),
        ]), $figures->checks[0], 'One error in 200 passes, one in 100 fails, and four requests are not judged.');
    }

    public function testTheServerErrorCheckStaysWithoutAJudgedHour(): void
    {
        self::assertEquals([new CheckRow(CheckKind::ServerErrors, null, [])], self::build([self::row('10:00', 'page', [20 => 4])])->checks);
    }

    public function testEveryBudgetedOperationWithAJudgedHourHasABudgetRow(): void
    {
        $checks = self::build([
            self::row('10:00', 'v1/omnisearch.query', [80 => 5]),
            self::row('11:00', 'v1/omnisearch.query', [400 => 5]),
            self::row('12:00', 'v1/omnisearch.query', [400 => 5]),
            self::row('10:00', 'v1/system.info.get', [20 => 4]),
            self::row('10:00', 'content:files', [9000 => 50]),
            self::row('10:00', 'page', [20 => 5]),
        ])->checks;

        self::assertEquals([
            new CheckRow(CheckKind::ServerErrors, null, [self::checkRun('10:00', '13:00', true)]),
            new CheckRow(CheckKind::Budget, 'page', [self::checkRun('10:00', '11:00', true)]),
            new CheckRow(CheckKind::Budget, 'v1/omnisearch.query', [self::checkRun('10:00', '11:00', true), self::checkRun('11:00', '13:00', false)]),
        ], $checks, 'Content has no budget, and an operation with fewer than 5 requests in every hour has no row.');
    }

    public function testTheWorkerLimitCheckAppearsOnlyWithALimit(): void
    {
        $rows = [self::row('10:00', 'page', [20 => 5]), self::row('11:00', 'page', [20 => 5]), self::row('12:00', 'page', [20 => 5])];
        $peaks = ['2026-12-23 10:00:00' => 4, '2026-12-23 11:00:00' => 5, '2026-12-23 12:00:00' => 2];

        self::assertNotContains(CheckKind::WorkerLimit, array_map(static fn (CheckRow $check): CheckKind => $check->kind, self::build($rows, $peaks)->checks));

        $figures = self::build($rows, $peaks, 4);
        self::assertSame(4, $figures->workerLimit);
        self::assertEquals(new CheckRow(CheckKind::WorkerLimit, null, [
            self::checkRun('10:00', '11:00', true),
            self::checkRun('11:00', '12:00', false),
            self::checkRun('12:00', '13:00', true),
        ]), $figures->checks[2] ?? null);
    }

    public function testARangeWithoutRequestsHasOnlyTheEmptyServerErrorRow(): void
    {
        $figures = self::build([], [], 4);

        self::assertSame([], $figures->totals);
        self::assertSame([], $figures->operations);
        self::assertEquals([new CheckRow(CheckKind::ServerErrors, null, []), new CheckRow(CheckKind::WorkerLimit, null, [])], $figures->checks);
    }

    /**
     * @param list<HourlyAggregate> $rows
     * @param array<string, int>    $peaks
     */
    private static function build(array $rows, array $peaks = [], ?int $workerLimit = null): HealthFigures
    {
        return HealthReportBuilder::build(
            $rows,
            $peaks,
            static fn (string $operation): Budget => match (true) {
                str_starts_with($operation, 'content:') => Budget::none(),
                'v1/omnisearch.query' === $operation => Budget::of(300),
                default => Budget::default(),
            },
            $workerLimit,
            [],
        );
    }

    /**
     * @param array<int, int> $durations the number of requests by duration in ms
     */
    private static function row(string $hour, string $operation, array $durations, int $status5xx = 0, int $databaseMs = 0, int $queries = 0): HourlyAggregate
    {
        $buckets = array_fill(0, Histogram::BUCKETS, 0);
        $requests = 0;
        $sum = 0;
        foreach ($durations as $ms => $count) {
            $buckets[Histogram::bucketOf($ms)] += $count;
            $requests += $count;
            $sum += $ms * $count;
        }

        return new HourlyAggregate(
            self::time($hour),
            $operation,
            $requests,
            $requests - $status5xx,
            0,
            0,
            $status5xx,
            $sum,
            [] === $durations ? 0 : max(array_keys($durations)),
            array_values($buckets),
            $databaseMs * $requests,
            $queries * $requests,
            2048,
        );
    }

    private static function checkRun(string $from, string $to, bool $passed): CheckRun
    {
        return new CheckRun(self::time($from), self::time($to), $passed);
    }

    private static function time(string $hour): \DateTimeImmutable
    {
        return new \DateTimeImmutable('2026-12-23 '.$hour.':00', new \DateTimeZone('UTC'));
    }
}
