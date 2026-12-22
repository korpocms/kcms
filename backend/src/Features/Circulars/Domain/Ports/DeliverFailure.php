<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeliverFailure implements Failure
{
    /** No mail server is configured. */
    case NotConfigured;

    /** The mail settings could not be read, or the circular could not be prepared; the error is logged. */
    case Failed;
}
