<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteSemesterFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
