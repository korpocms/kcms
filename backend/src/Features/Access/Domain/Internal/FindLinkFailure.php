<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum FindLinkFailure implements Failure
{
    /**
     * The link is unknown, expired, used, or replaced, or its account is
     * blocked. The cases are not told apart (ADR 030).
     */
    case Invalid;

    /** The stored kind of the link is unknown. */
    case CorruptRecord;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
