<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a directory of installed code is not fully removed.
 */
enum RemoveInstalledFailure implements Failure
{
    /** The directory or a file in it could not be removed. */
    case NotRemoved;
}
