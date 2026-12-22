<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum IssuePasswordLinkRefused implements IssuePasswordLinkFailure
{
    case UnknownUser;

    /**
     * The link was to be sent by e-mail, but the installation cannot send
     * e-mail. No link was issued, so an older one stays valid.
     */
    case MailUnavailable;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
