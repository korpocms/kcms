<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ArchiveFailure implements Failure
{
    /** The archive could not be written; the error is logged. */
    case StorageFailed;
}
