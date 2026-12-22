<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ActivityFailure implements Failure
{
    /** The cursor is not one a page of the activity log returned. */
    case InvalidCursor;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
