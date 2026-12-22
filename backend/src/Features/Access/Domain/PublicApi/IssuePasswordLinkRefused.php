<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

enum IssuePasswordLinkRefused implements IssuePasswordLinkFailure
{
    case UnknownUser;

    /**
     * The link was to be sent by e-mail, but the instance has no main
     * address, which links in mails need. No link was issued, so an older
     * one stays valid.
     */
    case MainAddressMissing;

    /**
     * The link was to be sent by e-mail, but no mail server is
     * configured. No link was issued, so an older one stays valid.
     */
    case MailNotConfigured;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
