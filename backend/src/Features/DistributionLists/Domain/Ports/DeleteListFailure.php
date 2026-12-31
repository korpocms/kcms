<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteListFailure implements Failure
{
    /** No Verteiler has this ID. */
    case UnknownList;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
