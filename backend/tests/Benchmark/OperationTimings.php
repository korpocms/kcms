<?php

declare(strict_types=1);

namespace Kcms\Tests\Benchmark;

use Kcms\Core\Performance\PublicApi\Budget;

/**
 * The measured requests of one benchmark case: an operation called with
 * one request body, against the operation's budget for its p95 (ADR 045).
 */
final class OperationTimings
{
    /** @var list<float> */
    private array $durationsMs = [];

    /** @var list<int> */
    private array $queries = [];

    /** @var list<int> */
    private array $databaseMs = [];

    public function __construct(
        public readonly string $label,
        public readonly string $operation,
        public readonly Budget $budget,
    ) {}

    public function add(float $durationMs, int $queries, int $databaseMs): void
    {
        $this->durationsMs[] = $durationMs;
        $this->queries[] = $queries;
        $this->databaseMs[] = $databaseMs;
    }

    public function requests(): int
    {
        return count($this->durationsMs);
    }

    /**
     * The duration that the given share of the requests did not exceed,
     * by the nearest rank.
     */
    public function percentile(float $share): float
    {
        $sorted = $this->durationsMs;
        sort($sorted);

        return $sorted[max(0, (int) ceil($share * count($sorted)) - 1)] ?? 0.0;
    }

    public function maximum(): float
    {
        return [] === $this->durationsMs ? 0.0 : max($this->durationsMs);
    }

    public function averageQueries(): float
    {
        return [] === $this->queries ? 0.0 : array_sum($this->queries) / count($this->queries);
    }

    public function averageDatabaseMs(): float
    {
        return [] === $this->databaseMs ? 0.0 : array_sum($this->databaseMs) / count($this->databaseMs);
    }

    /**
     * Whether the p95 exceeds the budget; an operation without a budget
     * never does.
     */
    public function isOverBudget(): bool
    {
        return null !== $this->budget->ms && $this->percentile(0.95) > $this->budget->ms;
    }

    /**
     * The results as a table with one row per case.
     *
     * @param list<self> $cases
     */
    public static function table(array $cases): string
    {
        $rows = [['case', 'operation', 'requests', 'p50 ms', 'p95 ms', 'max ms', 'queries', 'db ms', 'budget ms', 'result']];
        foreach ($cases as $case) {
            $rows[] = [
                $case->label,
                $case->operation,
                (string) $case->requests(),
                sprintf('%.1f', $case->percentile(0.5)),
                sprintf('%.1f', $case->percentile(0.95)),
                sprintf('%.1f', $case->maximum()),
                sprintf('%.1f', $case->averageQueries()),
                sprintf('%.1f', $case->averageDatabaseMs()),
                null === $case->budget->ms ? '-' : (string) $case->budget->ms,
                match (true) {
                    null === $case->budget->ms => '-',
                    $case->isOverBudget() => 'OVER',
                    default => 'OK',
                },
            ];
        }
        $widths = array_fill(0, count($rows[0]), 0);
        foreach ($rows as $row) {
            foreach ($row as $column => $cell) {
                $widths[$column] = max($widths[$column], mb_strlen($cell));
            }
        }
        $lines = [];
        foreach ($rows as $index => $row) {
            $cells = [];
            foreach ($row as $column => $cell) {
                // Names to the left, figures to the right.
                $padding = str_repeat(' ', $widths[$column] - mb_strlen($cell));
                $cells[] = $column < 2 ? $cell.$padding : $padding.$cell;
            }
            $lines[] = rtrim(implode('  ', $cells));
            if (0 === $index) {
                $lines[] = implode('  ', array_map(static fn (int $width): string => str_repeat('-', $width), $widths));
            }
        }

        return implode("\n", $lines)."\n";
    }
}
