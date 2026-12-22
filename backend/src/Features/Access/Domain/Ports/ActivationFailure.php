<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the mail was not sent.
 */
enum ActivationFailure implements Failure
{
    /** The instance has no main address, so the link would not be absolute; nothing was sent. */
    case MainAddressMissing;

    /** No mail server is configured; nothing was sent. */
    case MailNotConfigured;

    /** The mail could not be prepared, or the server could not be reached or refused it; the log says why. */
    case NotDelivered;
}
