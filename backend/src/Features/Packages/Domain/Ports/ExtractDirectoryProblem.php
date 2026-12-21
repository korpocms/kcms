<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * What went wrong in an ExtractDirectoryFailed.
 */
enum ExtractDirectoryProblem
{
    /** A leftover of an earlier attempt could not be removed. */
    case NotCleared;

    case NotCreated;
}
