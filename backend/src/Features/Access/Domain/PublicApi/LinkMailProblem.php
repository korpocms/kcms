<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Why a password link was not mailed (ADR 030). The first two are
 * settings an administrator completes; then nothing was sent.
 */
enum LinkMailProblem
{
    /** The instance has no main address, which links in mails need. */
    case MainAddressMissing;

    /** No mail server is configured. */
    case MailNotConfigured;

    /** The mail server could not be reached or refused the mail; the log says why. */
    case NotDelivered;
}
