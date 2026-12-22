<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

use Kcms\Core\Result\PublicApi\Failure;

enum ParseHandoverPeriodFailure implements Failure
{
    /** The period is shorter than 0 or longer than 90 days. */
    case OutOfRange;
}
