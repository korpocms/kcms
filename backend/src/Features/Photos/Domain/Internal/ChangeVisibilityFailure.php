<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ChangeVisibilityFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
