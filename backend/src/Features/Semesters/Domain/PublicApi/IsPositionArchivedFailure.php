<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum IsPositionArchivedFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
