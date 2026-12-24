<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum UpdateNodeFailure implements Failure
{
    /** The directory already has a node with this name key. */
    case NameTaken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
