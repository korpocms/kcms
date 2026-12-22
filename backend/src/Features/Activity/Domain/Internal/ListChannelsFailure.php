<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ListChannelsFailure implements Failure
{
    /** The channels could not be read; the error is logged. */
    case LogUnreadable;
}
