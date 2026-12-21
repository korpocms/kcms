<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why config/database.php could not be written. The old file, if any, is
 * unchanged.
 */
enum WriteDatabaseFailure implements Failure
{
    case DirectoryNotCreated;

    /** The system has no source of randomness for the temporary file name. */
    case RandomnessUnavailable;

    case TemporaryFileNotWritten;

    /** The temporary file could not be renamed over the file. */
    case FileNotReplaced;
}
