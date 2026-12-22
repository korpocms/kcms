<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a password link was not mailed.
 */
enum MailLinkFailure implements Failure
{
    /** The instance has no main address, which links in mails need; nothing was sent. */
    case MainAddressMissing;

    /** No mail server is configured; nothing was sent. */
    case MailNotConfigured;

    /** The mail could not be prepared, or the server could not be reached or refused it; the log says why. */
    case NotDelivered;
}
