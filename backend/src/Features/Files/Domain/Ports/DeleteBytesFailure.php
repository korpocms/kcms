<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteBytesFailure implements Failure
{
    /** The file system refused the operation; the error is logged. */
    case StorageFailed;
}
