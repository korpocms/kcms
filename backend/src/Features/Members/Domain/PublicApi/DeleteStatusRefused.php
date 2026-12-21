<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum DeleteStatusRefused implements DeleteStatusFailure
{
    /** No status has this ID. */
    case UnknownStatus;

    /** A status change uses this status. */
    case StatusInUse;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
