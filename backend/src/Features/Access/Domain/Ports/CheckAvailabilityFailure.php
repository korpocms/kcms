<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why password links cannot be mailed now.
 */
enum CheckAvailabilityFailure implements Failure
{
    /**
     * The instance has no main address, so a link would not be absolute.
     * Main addresses that cannot be read count as missing; the log says
     * why.
     */
    case MainAddressMissing;

    /**
     * No mail server is configured. Mail settings that cannot be read
     * count as none; the log says why.
     */
    case MailNotConfigured;
}
