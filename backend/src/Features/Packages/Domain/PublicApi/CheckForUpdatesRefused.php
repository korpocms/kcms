<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * Why the check did not run or its result cannot be shown.
 */
enum CheckForUpdatesRefused implements CheckForUpdatesFailure
{
    /** Other scheduled work runs right now, such as an update or another check. */
    case Busy;

    /** The check itself failed; the error is logged. An unreachable source is no failure: the last check says so. */
    case CheckFailed;

    /** The state of the updates cannot be read; the error is logged. */
    case OverviewUnreadable;
}
