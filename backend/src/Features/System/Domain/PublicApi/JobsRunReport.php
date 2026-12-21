<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The result of running the due jobs on request.
 */
final readonly class JobsRunReport
{
    /**
     * @param list<JobRunSummary> $jobs the jobs that ran, in order
     */
    public function __construct(
        public JobsRunStatus $status,
        public array $jobs,
    ) {}
}
