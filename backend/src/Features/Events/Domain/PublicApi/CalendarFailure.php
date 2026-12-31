<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum CalendarFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The dates of another feature could not be read; the error is logged. */
    case FurtherEntriesFailed;
}
