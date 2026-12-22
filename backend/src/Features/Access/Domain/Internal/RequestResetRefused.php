<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Why a password reset cannot be requested at all. None of the cases
 * depends on the address, so none reveals whether an account exists.
 */
enum RequestResetRefused implements RequestResetFailure
{
    /** The instance has no main address, which links in mails need. */
    case MainAddressMissing;

    /** No mail server is configured. */
    case MailNotConfigured;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
