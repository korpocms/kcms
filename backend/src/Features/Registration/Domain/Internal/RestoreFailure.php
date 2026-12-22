<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RestoreFailure implements Failure
{
    /** No archived request has this ID. */
    case UnknownRequest;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
