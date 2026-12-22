<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveAssociationNameFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
