<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum StoreBytesFailure implements Failure
{
    /** The file system refused the operation; the error is logged. */
    case StorageFailed;
}
