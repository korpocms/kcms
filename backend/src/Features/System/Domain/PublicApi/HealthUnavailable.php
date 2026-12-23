<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The health figures cannot be read; the error is logged.
 */
enum HealthUnavailable implements HealthFailure
{
    /** The aggregates, the peaks, or the request log cannot be read. */
    case FiguresUnreadable;

    case WorkerLimitUnreadable;
}
