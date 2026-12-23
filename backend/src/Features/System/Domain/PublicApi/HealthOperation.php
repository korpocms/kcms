<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The figures of one operation over the range (ADR 045).
 */
final readonly class HealthOperation
{
    /**
     * @param string                    $key          the operation key, such as v1/omnisearch.query
     * @param null|int                  $budgetMs     the p95 budget; null for an operation without one
     * @param int                       $serverErrors the requests answered with a 5xx status
     * @param int                       $phpAvgMs     the average time per request outside the database
     * @param float                     $queriesAvg   the average number of statements per request, to one decimal
     * @param list<HealthOperationHour> $hours        the hours with requests, in time order
     */
    public function __construct(
        public string $key,
        public ?int $budgetMs,
        public int $requests,
        public int $serverErrors,
        public int $p50Ms,
        public int $p95Ms,
        public int $maxMs,
        public int $databaseAvgMs,
        public int $phpAvgMs,
        public float $queriesAvg,
        public array $hours,
    ) {}
}
