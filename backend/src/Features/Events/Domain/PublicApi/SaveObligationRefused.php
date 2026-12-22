<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum SaveObligationRefused implements SaveObligationFailure
{
    /** No Verbindlichkeit has this ID. */
    case UnknownObligation;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
