<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the instance origins could not be written to config/instance.php.
 * The old file, if any, is unchanged.
 */
enum WriteInstanceOriginsFailure implements Failure
{
    /** The existing file cannot be read, so its other entries would be lost. */
    case FileUnreadable;

    /** The existing file is not a PHP file that returns an array literal. */
    case FileMalformed;

    case DirectoryNotCreated;

    /** The system has no source of randomness for the temporary file name. */
    case RandomnessUnavailable;

    case TemporaryFileNotWritten;

    /** The temporary file could not be renamed over the file. */
    case FileNotReplaced;
}
