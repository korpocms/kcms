<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update mode could not be stored. The old one is unchanged; the
 * error is logged.
 */
enum SaveUpdateModeStoreFailure implements Failure
{
    case FileNotWritten;
}
