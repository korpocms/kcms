<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum OrganizationFailure implements Failure
{
    /** No organization has this slug. */
    case UnknownOrganization;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
