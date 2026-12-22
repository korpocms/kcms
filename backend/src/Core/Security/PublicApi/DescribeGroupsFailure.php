<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum DescribeGroupsFailure implements Failure
{
    /** The caller may not read the groups, such as an anonymous visitor. */
    case Denied;

    /** A feature that defines groups could not list them; the error is logged. */
    case Failed;
}
