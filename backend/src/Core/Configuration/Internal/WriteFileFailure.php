<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a file could not be replaced. The old file, if any, is unchanged.
 */
enum WriteFileFailure implements Failure
{
    case DirectoryNotCreated;

    /** No random name for the temporary file: the system has no source of randomness. */
    case RandomnessUnavailable;

    case TemporaryFileNotWritten;

    /** The temporary file could not be renamed over the target. */
    case FileNotReplaced;
}
