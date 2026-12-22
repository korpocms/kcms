<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum SaveSemesterRefused implements SaveSemesterFailure
{
    /** No semester has this ID. */
    case UnknownSemester;

    /** Another semester starts on the same day. */
    case StartDateTaken;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
