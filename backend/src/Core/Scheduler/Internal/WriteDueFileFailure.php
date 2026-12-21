<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the due time could not be written. The old file, if any, is
 * unchanged; the cached value of this process is the new one.
 */
enum WriteDueFileFailure implements Failure
{
    case DirectoryNotCreated;

    /** The system has no source of randomness for the temporary file name. */
    case RandomnessUnavailable;

    case TemporaryFileNotWritten;

    /** The temporary file could not be renamed over the due file. */
    case FileNotReplaced;
}
