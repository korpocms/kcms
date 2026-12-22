<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeletePositionFailure implements Failure
{
    /** No position has this ID. */
    case UnknownPosition;

    /** This position is held in a semester. */
    case PositionHeld;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
