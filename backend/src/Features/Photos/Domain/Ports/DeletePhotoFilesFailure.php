<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum DeletePhotoFilesFailure implements Failure
{
    /** A file could not be removed; the error is logged. */
    case StorageFailed;
}
