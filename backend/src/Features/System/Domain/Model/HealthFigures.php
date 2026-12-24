<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The health figures of a range of whole hours (ADR 045).
 */
final readonly class HealthFigures
{
    /**
     * @param list<HourTotals>       $totals     the hours with requests, in time order
     * @param list<OperationFigures> $operations the most requests first
     * @param list<CheckRow>         $checks
     * @param list<SlowEntry>        $slowest    the slowest first
     */
    public function __construct(
        public array $totals,
        public array $operations,
        public array $checks,
        public ?int $workerLimit,
        public array $slowest,
    ) {}
}
