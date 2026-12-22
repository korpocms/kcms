<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum UseLinkFailure implements Failure
{
    /**
     * The link is unknown, expired, used, or replaced, or its account is
     * blocked. The cases are not told apart (ADR 030).
     */
    case Invalid;

    /** The password is shorter than the policy allows; the link stays valid. */
    case PasswordTooShort;

    /** The password is longer than the policy allows; the link stays valid. */
    case PasswordTooLong;

    /** The stored kind of the link is unknown. */
    case CorruptRecord;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
