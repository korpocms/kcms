<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum CreatePageFailure implements Failure
{
    /** The title is not one line of 1 to 200 characters. */
    case TitleInvalid;

    /** The slug is empty, too long, or has other characters than lower-case letters, digits, and inner hyphens. */
    case SlugMalformed;

    /** The address belongs to another part of KCMS (ADR 021). */
    case SlugReserved;

    /** Another page has the slug. */
    case SlugTaken;

    /** The system could not provide random bytes for an ID. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
