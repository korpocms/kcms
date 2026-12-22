<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteMemberLinksFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
