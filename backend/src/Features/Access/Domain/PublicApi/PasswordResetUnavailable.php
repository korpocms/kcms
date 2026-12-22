<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Why no password reset can be requested now. None of the cases depends
 * on the e-mail address, so none reveals whether an account exists.
 */
enum PasswordResetUnavailable implements RequestPasswordResetFailure
{
    /** The instance has no main address, which links in mails need. */
    case MainAddressMissing;

    /** No mail server is configured. */
    case MailNotConfigured;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
