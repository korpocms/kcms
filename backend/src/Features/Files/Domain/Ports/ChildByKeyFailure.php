<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ChildByKeyFailure implements Failure
{
    /** The directory has no node with this name key. */
    case NotFound;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
