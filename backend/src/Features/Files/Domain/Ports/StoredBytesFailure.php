<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum StoredBytesFailure implements Failure
{
    /** The storage could not be read; the error is logged. */
    case StorageFailed;
}
