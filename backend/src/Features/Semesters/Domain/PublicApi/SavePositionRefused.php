<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum SavePositionRefused implements SavePositionFailure
{
    /** No position has this ID. */
    case UnknownPosition;

    /** The position is a Charge but has no Kürzel. */
    case AbbreviationMissing;

    /** The position is archived and no longer changed. */
    case Archived;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
