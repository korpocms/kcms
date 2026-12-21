<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * What a job reports after a run.
 */
enum JobResult
{
    /** The work is done; the job is due again after its interval. */
    case Done;

    /** The budget ended first; the job is due again at the next trigger. */
    case MoreWork;
}
