<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum VisibleEventFailure implements Failure
{
    /** No event has this ID, or the caller may not see it (ADR 039). */
    case UnknownEvent;

    /** The feature that owns events could not read them. */
    case EventsUnavailable;
}
