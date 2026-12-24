<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the slowest requests could not be read. The error is logged.
 */
enum ReadSlowestFailure implements Failure
{
    case LogUnreadable;
}
