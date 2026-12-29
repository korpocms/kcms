<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteFaviconFailure implements Failure
{
    /** The favicon could not be deleted; the error is logged. */
    case StorageFailed;
}
