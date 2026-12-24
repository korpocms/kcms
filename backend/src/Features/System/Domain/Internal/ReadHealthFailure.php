<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the health figures could not be read. The error is logged.
 */
enum ReadHealthFailure implements Failure
{
    /** The aggregates, the peaks, or the request log cannot be read. */
    case FiguresUnreadable;

    case WorkerLimitUnreadable;
}
