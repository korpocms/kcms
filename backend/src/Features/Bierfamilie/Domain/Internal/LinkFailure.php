<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum LinkFailure implements Failure
{
    /** The Leibbursch is not a member. */
    case UnknownMember;

    /** The member would be their own Leibbursch. */
    case SelfAsLeibbursch;

    /** The Leibbursch is the member's Leibfux, or a Leibfux of theirs further down. */
    case LeibfuxAsLeibbursch;

    /** A Leibbursch is given without the day the link began. */
    case MissingSince;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
