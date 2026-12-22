<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum UpcomingFailure implements Failure
{
    /** The series has more dates than sabre/vobject expands; the error is logged. */
    case TooManyOccurrences;
}
