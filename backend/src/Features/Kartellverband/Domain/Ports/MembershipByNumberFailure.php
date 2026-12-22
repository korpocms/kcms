<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum MembershipByNumberFailure implements Failure
{
    case NotFound;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
