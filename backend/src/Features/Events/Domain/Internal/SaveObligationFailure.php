<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveObligationFailure implements Failure
{
    /** No Verbindlichkeit has this ID. */
    case UnknownObligation;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
