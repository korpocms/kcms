<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the notice was not sent.
 */
enum AdminNoticeFailure implements Failure
{
    /** No mail server is configured; nothing was sent. */
    case MailNotConfigured;

    /** The mail could not be prepared, or the server could not be reached or refused it; the log says why. */
    case NotDelivered;
}
