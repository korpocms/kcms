<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum OccurrencesRefused implements OccurrencesFailure
{
    /** The range ends before it starts, or spans more days than allowed. */
    case InvalidRange;

    /** A series has more dates than can be expanded; the error is logged. */
    case TooManyOccurrences;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
