<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteObligationFailure implements Failure
{
    /** No Verbindlichkeit has this ID. */
    case UnknownObligation;

    /** Events use the Verbindlichkeit. */
    case InUse;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
