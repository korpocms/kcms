<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The cases without data.
 */
enum SwitchReleaseError implements SwitchReleaseFailure
{
    /** The development release is never replaced by an update. */
    case DevelopmentRelease;

    /** The system has no source of randomness for a temporary file name. */
    case RandomnessUnavailable;

    /** The directory of the paths file could not be created. */
    case PathsFileDirectoryNotCreated;

    /** The system has no source of randomness for the temporary paths file. */
    case PathsFileRandomnessUnavailable;

    /** The temporary paths file could not be written. */
    case PathsFileTemporaryFileNotWritten;

    /** The temporary paths file could not be renamed over the paths file. */
    case PathsFileNotReplaced;
}
