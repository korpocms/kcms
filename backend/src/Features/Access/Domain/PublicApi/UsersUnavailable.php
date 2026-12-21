<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum UsersUnavailable implements UsersFailure
{
    /** A stored user ID is no valid user reference. */
    case CorruptUserId;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
