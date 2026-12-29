<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum UpcomingEventsFailure implements Failure
{
    /** The events could not be read; the error is logged. */
    case Unavailable;
}
