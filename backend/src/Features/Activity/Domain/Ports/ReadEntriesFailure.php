<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ReadEntriesFailure implements Failure
{
    /** The log could not be read; the error is logged. */
    case LogUnreadable;
}
