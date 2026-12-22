<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DatesFailure implements Failure
{
    /** The series has more dates than sabre/vobject expands. */
    case TooManyOccurrences;
}
