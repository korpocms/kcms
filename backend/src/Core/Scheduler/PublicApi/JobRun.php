<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * One job in a scheduler run.
 */
final readonly class JobRun
{
    public function __construct(
        public string $jobId,
        public JobOutcome $outcome,
    ) {}
}
