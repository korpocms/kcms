<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ContactSettingsFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The system could not provide random bytes for the form key. */
    case RandomnessFailed;
}
