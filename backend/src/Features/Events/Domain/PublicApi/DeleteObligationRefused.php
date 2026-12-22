<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum DeleteObligationRefused implements DeleteObligationFailure
{
    /** No Verbindlichkeit has this ID. */
    case UnknownObligation;

    /** Events use the Verbindlichkeit. */
    case InUse;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
