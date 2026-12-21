<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * What went wrong in a PlaceReleaseFailure.
 */
enum PlaceReleaseProblem
{
    /** The version directory is the active release. */
    case ActiveVersion;

    /** A leftover of an earlier attempt could not be removed. */
    case NotCleared;

    /** The parent of the version directory could not be created. */
    case DirectoryNotCreated;

    /** The staged files could not be moved to the version directory. */
    case NotMoved;
}
