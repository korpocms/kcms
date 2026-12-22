<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * How an event repeats: daily, weekly, or monthly, every interval units,
 * up to and including the last day in the instance's time zone, in the
 * form YYYY-MM-DD.
 */
final readonly class RecurrenceView
{
    public function __construct(
        public string $frequency,
        public int $interval,
        public string $until,
    ) {}
}
