<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum InspectPasswordLinkFailure implements Failure
{
    /**
     * The link is unknown, expired, used, or replaced, or its account is
     * blocked. It never tells which.
     */
    case InvalidLink;

    /** The stored kind of the link is unknown. */
    case CorruptRecord;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
