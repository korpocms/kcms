<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum UsePasswordLinkFailure implements Failure
{
    /**
     * The link is unknown, expired, used, or replaced, or its account is
     * blocked. It never tells which.
     */
    case InvalidLink;

    /** The password has fewer than 12 characters (ADR 030); the link stays valid. */
    case PasswordTooShort;

    /** The password has more than 128 characters (ADR 030); the link stays valid. */
    case PasswordTooLong;

    /** The stored kind of the link is unknown. */
    case CorruptRecord;

    /** A stored user ID is no valid user reference. */
    case CorruptUserId;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
