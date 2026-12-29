<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum InsertRevisionFailure implements Failure
{
    case UnknownPage;

    /** The page already has a revision with the number. */
    case NumberTaken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
