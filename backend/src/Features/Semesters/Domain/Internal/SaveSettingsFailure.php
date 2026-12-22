<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveSettingsFailure implements Failure
{
    /** The handover period is shorter than 0 or longer than 90 days. */
    case HandoverDaysOutOfRange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
