<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details are logged where it happens.
 */
enum SupersedeUpdateFailure implements Failure
{
    /** The database could not be used. */
    case DatabaseFailed;
}
