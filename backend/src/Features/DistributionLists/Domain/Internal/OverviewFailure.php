<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum OverviewFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members or their statuses could not be read. */
    case MembersUnavailable;
}
