<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum VisibleEventsFailure implements Failure
{
    /** The feature that owns events could not read them. */
    case EventsUnavailable;
}
