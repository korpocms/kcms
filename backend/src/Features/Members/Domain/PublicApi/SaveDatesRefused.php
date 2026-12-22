<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum SaveDatesRefused implements SaveDatesFailure
{
    /** No member has this ID. */
    case UnknownMember;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
