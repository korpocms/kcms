<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteOrganizationFailure implements Failure
{
    /** No organization has this ID. */
    case UnknownOrganization;

    /** The organization is the mother of another, or another merged into it. */
    case StillReferenced;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
