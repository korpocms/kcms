<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum UpcomingEventsFailure implements Failure
{
    /** The feature that owns events could not read them; the error is logged. */
    case Failed;
}
