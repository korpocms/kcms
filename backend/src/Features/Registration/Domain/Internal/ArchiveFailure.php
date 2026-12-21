<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ArchiveFailure implements Failure
{
    /** No pending request has this ID. */
    case UnknownRequest;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
