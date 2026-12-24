<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum PhotoByIdFailure implements Failure
{
    /** No photo has this ID. */
    case UnknownPhoto;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
