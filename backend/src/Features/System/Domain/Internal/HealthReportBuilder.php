<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Performance\PublicApi\AggregateReader;
use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\Histogram;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Features\System\Domain\Model\CheckKind;
use Kcms\Features\System\Domain\Model\CheckRow;
use Kcms\Features\System\Domain\Model\HealthFigures;
use Kcms\Features\System\Domain\Model\HourTotals;
use Kcms\Features\System\Domain\Model\OperationFigures;
use Kcms\Features\System\Domain\Model\OperationHour;
use Kcms\Features\System\Domain\Model\SlowEntry;

/**
 * Computes the figures of the Health page from the hourly aggregates and
 * peaks of a range (ADR 045): the totals per hour, the figures per
 * operation, and the checks per hour, merged into runs.
 */
final class HealthReportBuilder
{
    /** The share of 5xx responses from which an hour fails the server error check. */
    private const float SERVER_ERROR_SHARE = 0.01;

    /**
     * @param list<HourlyAggregate>    $rows        the aggregates of the range, in time order
     * @param array<string, int>       $peaks       the parallel peaks, keyed by AggregateReader::HOUR_KEY_FORMAT
     * @param \Closure(string): Budget $budgets     the budget of an operation key
     * @param null|int                 $workerLimit the number of PHP workers; no worker limit check without it
     * @param list<SlowEntry>          $slowest     the slowest requests, the slowest first
     */
    public static function build(array $rows, array $peaks, \Closure $budgets, ?int $workerLimit, array $slowest): HealthFigures
    {
        $totals = self::totals($rows, $peaks);

        return new HealthFigures(
            $totals,
            self::operations($rows, $budgets),
            [
                self::serverErrors($totals),
                ...self::budgets($rows, $budgets),
                ...null === $workerLimit ? [] : [self::workerLimit($peaks, $workerLimit)],
            ],
            $workerLimit,
            $slowest,
        );
    }

    /**
     * @param list<HourlyAggregate> $rows
     * @param array<string, int>    $peaks
     *
     * @return list<HourTotals>
     */
    private static function totals(array $rows, array $peaks): array
    {
        /** @var array<string, non-empty-list<HourlyAggregate>> $byHour */
        $byHour = [];
        foreach ($rows as $row) {
            $byHour[self::key($row->hour)][] = $row;
        }
        ksort($byHour);
        $totals = [];
        foreach ($byHour as $key => $hourRows) {
            $totals[] = new HourTotals(
                $hourRows[0]->hour,
                self::sum($hourRows, static fn (HourlyAggregate $row): int => $row->requests),
                self::sum($hourRows, static fn (HourlyAggregate $row): int => $row->status2xx),
                self::sum($hourRows, static fn (HourlyAggregate $row): int => $row->status3xx),
                self::sum($hourRows, static fn (HourlyAggregate $row): int => $row->status4xx),
                self::sum($hourRows, static fn (HourlyAggregate $row): int => $row->status5xx),
                self::buckets($hourRows),
                self::sum($hourRows, static fn (HourlyAggregate $row): int => $row->durationSumMs),
                $peaks[$key] ?? null,
            );
        }

        return $totals;
    }

    /**
     * @param list<HourlyAggregate>    $rows
     * @param \Closure(string): Budget $budgets
     *
     * @return list<OperationFigures>
     */
    private static function operations(array $rows, \Closure $budgets): array
    {
        $operations = [];
        foreach (self::byOperation($rows) as $key => $operationRows) {
            $requests = self::sum($operationRows, static fn (HourlyAggregate $row): int => $row->requests);
            $buckets = self::buckets($operationRows);
            $maxMs = max(array_map(static fn (HourlyAggregate $row): int => $row->durationMaxMs, $operationRows));
            $durationSum = self::sum($operationRows, static fn (HourlyAggregate $row): int => $row->durationSumMs);
            $databaseSum = self::sum($operationRows, static fn (HourlyAggregate $row): int => $row->databaseSumMs);
            $queriesSum = self::sum($operationRows, static fn (HourlyAggregate $row): int => $row->queriesSum);
            $operations[] = new OperationFigures(
                $key,
                $budgets($key)->ms,
                $requests,
                self::sum($operationRows, static fn (HourlyAggregate $row): int => $row->status5xx),
                Histogram::percentile($buckets, 0.5, $maxMs) ?? 0,
                Histogram::percentile($buckets, 0.95, $maxMs) ?? 0,
                $maxMs,
                self::average($databaseSum, $requests),
                self::average(max(0, $durationSum - $databaseSum), $requests),
                $requests > 0 ? round($queriesSum / $requests, 1) : 0.0,
                array_map(static fn (HourlyAggregate $row): OperationHour => new OperationHour($row->hour, $row->requests, $row->p95() ?? 0), $operationRows),
            );
        }
        usort($operations, static fn (OperationFigures $a, OperationFigures $b): int => [$b->requests, $a->key] <=> [$a->requests, $b->key]);

        return $operations;
    }

    /**
     * Every hour with at least MIN_REQUESTS requests is judged: it passes
     * while less than 1% of them got a 5xx status. The row stays even
     * without a judged hour, so the page shows that the check exists.
     *
     * @param list<HourTotals> $totals
     */
    private static function serverErrors(array $totals): CheckRow
    {
        $passed = [];
        foreach ($totals as $hour) {
            if ($hour->requests >= BudgetCheck::MIN_REQUESTS) {
                $passed[$hour->hour->getTimestamp()] = $hour->status5xx / $hour->requests < self::SERVER_ERROR_SHARE;
            }
        }

        return new CheckRow(CheckKind::ServerErrors, null, CheckRuns::of($passed));
    }

    /**
     * One row per operation with a budget and at least one judged hour,
     * by operation key.
     *
     * @param list<HourlyAggregate>    $rows
     * @param \Closure(string): Budget $budgets
     *
     * @return list<CheckRow>
     */
    private static function budgets(array $rows, \Closure $budgets): array
    {
        $checks = [];
        $byOperation = self::byOperation($rows);
        ksort($byOperation, SORT_STRING);
        foreach ($byOperation as $key => $operationRows) {
            $budget = $budgets($key);
            $passed = [];
            foreach ($operationRows as $row) {
                $hourPassed = BudgetCheck::passes($row, $budget);
                if (null !== $hourPassed) {
                    $passed[$row->hour->getTimestamp()] = $hourPassed;
                }
            }
            if ([] !== $passed) {
                $checks[] = new CheckRow(CheckKind::Budget, $key, CheckRuns::of($passed));
            }
        }

        return $checks;
    }

    /**
     * Every hour with a peak is judged: it passes while the peak stays at
     * or below the worker limit.
     *
     * @param array<string, int> $peaks
     */
    private static function workerLimit(array $peaks, int $workerLimit): CheckRow
    {
        $utc = new \DateTimeZone('UTC');
        $passed = [];
        foreach ($peaks as $key => $peak) {
            $hour = \DateTimeImmutable::createFromFormat('!'.AggregateReader::HOUR_KEY_FORMAT, $key, $utc);
            if (false !== $hour) {
                $passed[$hour->getTimestamp()] = $peak <= $workerLimit;
            }
        }

        return new CheckRow(CheckKind::WorkerLimit, null, CheckRuns::of($passed));
    }

    /**
     * @param list<HourlyAggregate> $rows
     *
     * @return array<string, non-empty-list<HourlyAggregate>> in time order per operation
     */
    private static function byOperation(array $rows): array
    {
        $byOperation = [];
        foreach ($rows as $row) {
            $byOperation[$row->operation][] = $row;
        }

        return $byOperation;
    }

    /**
     * @param non-empty-list<HourlyAggregate> $rows
     *
     * @return list<int>
     */
    private static function buckets(array $rows): array
    {
        $buckets = array_fill(0, Histogram::BUCKETS, 0);
        foreach ($rows as $row) {
            foreach ($row->buckets as $index => $count) {
                $buckets[$index] = ($buckets[$index] ?? 0) + $count;
            }
        }

        return array_values($buckets);
    }

    /**
     * @param list<HourlyAggregate>          $rows
     * @param \Closure(HourlyAggregate): int $figure
     */
    private static function sum(array $rows, \Closure $figure): int
    {
        return array_sum(array_map($figure, $rows));
    }

    private static function average(int $sum, int $requests): int
    {
        return $requests > 0 ? (int) round($sum / $requests) : 0;
    }

    private static function key(\DateTimeImmutable $hour): string
    {
        return $hour->setTimezone(new \DateTimeZone('UTC'))->format(AggregateReader::HOUR_KEY_FORMAT);
    }
}
