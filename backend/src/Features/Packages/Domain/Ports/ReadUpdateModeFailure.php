<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the stored update mode could not be read. The error is logged.
 */
enum ReadUpdateModeFailure implements Failure
{
    case FileUnreadable;

    /** The file holds no known update mode. */
    case FileInvalid;
}
