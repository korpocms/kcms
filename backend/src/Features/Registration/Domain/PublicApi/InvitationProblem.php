<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * Why an invitation was not mailed. The first two are settings an
 * administrator completes.
 */
enum InvitationProblem
{
    /** The instance has no main address, which links in mails need. */
    case MainAddressMissing;

    /** No mail server is configured. */
    case MailNotConfigured;

    /** The mail server could not be reached or refused the mail. */
    case NotDelivered;

    /** No link could be issued; the log says why. */
    case NotIssued;
}
