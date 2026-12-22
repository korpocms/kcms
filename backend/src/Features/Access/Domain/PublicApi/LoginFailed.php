<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum LoginFailed implements LoginFailure
{
    /**
     * The e-mail address and password do not belong to an active account.
     * It never tells which part was wrong or whether the account exists.
     */
    case InvalidCredentials;

    /** A stored user ID is no valid user reference. */
    case CorruptUserId;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
