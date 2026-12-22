<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * A message to many recipients did not reach the transport.
 */
enum BulkMailNotSent implements Failure
{
    /** No mail server is configured. */
    case NotConfigured;

    /** The mail settings cannot be read; the log says why. */
    case SettingsUnreadable;
}
