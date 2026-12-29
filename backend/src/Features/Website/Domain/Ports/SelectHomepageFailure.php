<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum SelectHomepageFailure implements Failure
{
    case UnknownPage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
