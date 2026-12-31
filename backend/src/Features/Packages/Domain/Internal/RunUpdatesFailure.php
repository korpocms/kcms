<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update run stopped. A failed step is no failure of the run: it
 * is recorded as the last error of its update, which is rolled back. The
 * details of each case are logged where it happens.
 */
enum RunUpdatesFailure implements Failure
{
    /** The updates could not be read or their progress saved. */
    case UpdatesUnavailable;

    /** The update mode cannot be read, so no update starts by itself. */
    case ModeUnreadable;
}
