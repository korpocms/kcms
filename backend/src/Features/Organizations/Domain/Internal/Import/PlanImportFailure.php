<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Core\Result\PublicApi\Failure;

enum PlanImportFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
