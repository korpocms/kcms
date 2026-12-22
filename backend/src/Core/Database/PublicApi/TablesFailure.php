<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum TablesFailure implements Failure
{
    /** The database did not list its tables; the error is logged. */
    case DatabaseFailed;
}
