<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * One job in a run of the due jobs.
 */
final readonly class JobRunSummary
{
    public function __construct(
        public string $jobId,
        public JobRunOutcome $outcome,
    ) {}
}
