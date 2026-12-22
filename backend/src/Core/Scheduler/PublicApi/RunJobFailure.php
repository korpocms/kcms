<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * A job could not do its work. The job logs the details where it
 * happens; the scheduler records the failure and retries the job with
 * increasing delay.
 */
enum RunJobFailure implements Failure
{
    case Failed;
}
