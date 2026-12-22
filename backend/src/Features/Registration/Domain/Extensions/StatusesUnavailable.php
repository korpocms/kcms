<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

enum StatusesUnavailable implements StatusesFailure
{
    /** The feature that owns members could not read the statuses. */
    case Failed;
}
