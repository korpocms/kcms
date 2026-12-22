<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * How an event repeats: every interval days, weeks, or months up to and
 * including the last day, in the form YYYY-MM-DD in the instance's time
 * zone.
 */
final readonly class Recurrence
{
    public function __construct(
        public Frequency $frequency,
        public int $interval,
        public string $until,
    ) {}
}
