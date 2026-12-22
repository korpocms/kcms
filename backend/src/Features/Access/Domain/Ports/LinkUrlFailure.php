<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum LinkUrlFailure implements Failure
{
    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;
}
