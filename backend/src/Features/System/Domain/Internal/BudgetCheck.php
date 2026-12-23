<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Performance\PublicApi\Budget;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;

/**
 * Judges the hour of an operation against its budget (ADR 045): its p95
 * must not exceed the budget. An operation without a budget and an hour
 * with fewer than MIN_REQUESTS requests are not judged.
 */
final class BudgetCheck
{
    /** Below this many requests in an hour, p95 says too little to judge. */
    public const int MIN_REQUESTS = 5;

    /**
     * Whether the hour stays within the budget; null if it is not judged.
     */
    public static function passes(HourlyAggregate $hour, Budget $budget): ?bool
    {
        $p95 = $hour->p95();
        if (null === $budget->ms || $hour->requests < self::MIN_REQUESTS || null === $p95) {
            return null;
        }

        return !$budget->exceeds($p95);
    }
}
