<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ActivityRetentionFailure implements Failure
{
    /** The database could not be used, or the setting is missing; the error is logged. */
    case DatabaseFailed;
}
