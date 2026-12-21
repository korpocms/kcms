<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum NumberOfFailure implements Failure
{
    /** The member has no KV number. */
    case NoNumber;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
