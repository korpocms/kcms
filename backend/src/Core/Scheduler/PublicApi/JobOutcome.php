<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * How one job ended in a run.
 */
enum JobOutcome
{
    case Done;

    case MoreWork;

    case Failed;
}
