<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DetailsFailure implements Failure
{
    /** No Verteiler has this ID. */
    case UnknownList;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members, their statuses, or the positions could not be read. */
    case MembersUnavailable;
}
