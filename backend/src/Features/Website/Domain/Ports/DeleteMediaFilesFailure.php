<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteMediaFilesFailure implements Failure
{
    /** A file could not be removed; the error is logged. */
    case StorageFailed;
}
