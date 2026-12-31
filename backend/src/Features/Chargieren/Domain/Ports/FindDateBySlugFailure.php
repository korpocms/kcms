<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum FindDateBySlugFailure implements Failure
{
    case NotFound;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
