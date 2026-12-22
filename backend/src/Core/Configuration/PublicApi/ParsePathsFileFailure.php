<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the array the paths file returned was rejected.
 */
enum ParsePathsFileFailure implements Failure
{
    case NotAnArray;
    case MissingCodeEntry;
    case MissingDataEntry;
    case MissingReleaseEntry;

    /** The code directory is not an absolute path without "..". */
    case InvalidCodeDirectory;

    /** The data directory is not an absolute path without "..". */
    case InvalidDataDirectory;

    /** The release ID is empty or contains other characters than letters, digits, and ".+_-". */
    case InvalidReleaseId;
}
