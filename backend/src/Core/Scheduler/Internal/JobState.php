<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

/**
 * The stored state of one job: when it is next due and how often it has
 * failed in a row.
 */
final readonly class JobState
{
    public function __construct(
        public string $jobId,
        public int $nextRunAt,
        public int $failures = 0,
    ) {}
}
