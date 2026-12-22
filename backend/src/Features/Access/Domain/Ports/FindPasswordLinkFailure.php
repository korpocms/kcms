<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum FindPasswordLinkFailure implements Failure
{
    case NotFound;

    /** The stored kind of the link is unknown. */
    case CorruptRecord;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
