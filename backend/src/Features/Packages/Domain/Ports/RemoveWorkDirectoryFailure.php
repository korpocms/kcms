<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the work directory of an update is not fully removed.
 */
enum RemoveWorkDirectoryFailure implements Failure
{
    /** The directory or a file in it could not be removed. */
    case NotRemoved;
}
