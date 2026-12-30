<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum FindOrganizationBySlugFailure implements Failure
{
    /** No organization has this slug. */
    case NotFound;

    /** The database could not be used, or holds a value that does not parse; the error is logged. */
    case DatabaseFailed;
}
