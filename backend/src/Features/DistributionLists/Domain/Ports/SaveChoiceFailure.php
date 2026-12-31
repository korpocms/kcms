<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveChoiceFailure implements Failure
{
    /** No Verteiler has this ID any more. */
    case UnknownList;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
