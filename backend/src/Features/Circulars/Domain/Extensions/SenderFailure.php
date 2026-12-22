<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum SenderFailure implements Failure
{
    /** The caller is not signed in. */
    case NoUser;

    /** The caller's data could not be read; the error is logged. */
    case Failed;
}
