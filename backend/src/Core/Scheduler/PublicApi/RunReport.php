<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * The result of a scheduler run: its status and the jobs that ran.
 */
final readonly class RunReport
{
    /**
     * @param list<JobRun> $jobs
     */
    public function __construct(
        public RunStatus $status,
        public array $jobs = [],
    ) {}
}
