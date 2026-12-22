<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum CreateUserRefused implements CreateUserFailure
{
    /** The e-mail address or the display name is invalid. */
    case InvalidData;

    /** An account with this e-mail address exists already. */
    case EmailTaken;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
