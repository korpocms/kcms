<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum SendInvitationRefused implements SendInvitationFailure
{
    case UnknownUser;

    /** The account has a password already, so there is nothing to activate. */
    case HasPassword;

    /** The account is blocked; a link would not work. */
    case Blocked;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
