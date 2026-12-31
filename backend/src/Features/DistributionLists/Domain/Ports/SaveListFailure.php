<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveListFailure implements Failure
{
    /** Another Verteiler has the name, ignoring case. */
    case NameTaken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
