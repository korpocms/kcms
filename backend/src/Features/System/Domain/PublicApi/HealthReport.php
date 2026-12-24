<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The health figures of a range of whole hours (ADR 045). Only hours
 * with requests appear.
 */
final readonly class HealthReport
{
    /**
     * @param list<HealthHour>      $totals      in time order
     * @param list<HealthOperation> $operations  the most requests first
     * @param list<HealthCheck>     $checks      server errors, the budgets by operation key, then the worker limit when it is set
     * @param null|int              $workerLimit the number of PHP workers; null while none is set
     * @param list<SlowRequest>     $slowest     the slowest first
     */
    public function __construct(
        public array $totals,
        public array $operations,
        public array $checks,
        public ?int $workerLimit,
        public array $slowest,
    ) {}
}
