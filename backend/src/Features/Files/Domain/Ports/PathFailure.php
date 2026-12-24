<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum PathFailure implements Failure
{
    /** No node has this ID. */
    case NotFound;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
