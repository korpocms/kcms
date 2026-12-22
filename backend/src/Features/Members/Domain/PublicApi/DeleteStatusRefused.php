<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum DeleteStatusRefused implements DeleteStatusFailure
{
    /** No status has this ID. */
    case UnknownStatus;

    /** A status change uses this status. */
    case StatusInUse;

    /**
     * Another feature could not remove what it keeps about the status,
     * such as its grants, so the status is kept; the error is logged.
     */
    case ListenerFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
