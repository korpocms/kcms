<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update check stopped. A rejected or unreachable index is no
 * failure of the check: it is recorded as the last error of its source.
 * The details of each case are logged where it happens.
 */
enum CheckUpdatesFailure implements Failure
{
    /** The repository sources could not be read. */
    case SourcesUnavailable;

    /** The outcome of a source's check could not be recorded. */
    case CheckNotRecorded;

    /** The updates could not be read or saved. */
    case UpdatesUnavailable;

    /** The system could not provide random bytes for the id of an update. */
    case RandomnessFailed;
}
