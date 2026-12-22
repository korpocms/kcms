<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum RevokeAllFailure implements Failure
{
    /** The caller lacks the permission the feature checks. */
    case Denied;

    /** The feature could not remove its grants; the error is logged. */
    case Failed;
}
