<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ArchivePhotosFailure implements Failure
{
    /** The archive could not be written; the error is logged. */
    case StorageFailed;
}
