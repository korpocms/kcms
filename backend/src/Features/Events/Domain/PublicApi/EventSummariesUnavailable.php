<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

enum EventSummariesUnavailable implements EventSummariesFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
