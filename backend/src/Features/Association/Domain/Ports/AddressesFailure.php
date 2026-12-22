<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum AddressesFailure implements Failure
{
    /** config/instance.php cannot be used; the failure is logged. */
    case ConfigurationFailed;
}
