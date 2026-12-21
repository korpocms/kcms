<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details are logged where it happens. The old file, if any, is unchanged.
 */
enum SaveDatabaseFailure implements Failure
{
    case FileNotWritten;
}
