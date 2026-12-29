<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Result\PublicApi\Failure;

enum EventsStateFailure implements Failure
{
    /** The events could not be read. */
    case EventsUnavailable;
}
