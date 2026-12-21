<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The old file, if any, is unchanged.
 */
enum WriteSetupCodeFailure implements Failure
{
    /** The system has no source of randomness for the temporary file name. */
    case RandomnessUnavailable;

    case TemporaryFileNotWritten;

    /** The temporary file could not be renamed over the file. */
    case FileNotReplaced;
}
