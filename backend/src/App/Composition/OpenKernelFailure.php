<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the kernel could not be opened. The detailed reason is written to
 * the PHP error log, because there is no log of the request yet.
 */
enum OpenKernelFailure implements Failure
{
    /** A configuration file or setting of the installation is invalid. */
    case ConfigurationInvalid;

    /** The system has no randomness for the correlation ID of the log. */
    case RandomnessUnavailable;
}
