<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum DeletePositionRefused implements DeletePositionFailure
{
    /** No position has this ID. */
    case UnknownPosition;

    /** This position is held in a semester. */
    case PositionHeld;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
