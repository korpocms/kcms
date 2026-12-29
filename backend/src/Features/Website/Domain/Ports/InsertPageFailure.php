<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum InsertPageFailure implements Failure
{
    /** Another page has the slug. */
    case SlugTaken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
