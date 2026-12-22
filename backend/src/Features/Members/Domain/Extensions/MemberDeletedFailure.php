<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum MemberDeletedFailure implements Failure
{
    /** The caller lacks a permission the other feature checks. */
    case Denied;

    /** The other feature could not delete its data; the error is logged. */
    case Failed;
}
