<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DeleteOrganizationFailure implements Failure
{
    /** No organization has this ID. */
    case UnknownOrganization;

    /** The organization is the mother of another, another merged into it, or a record of another feature refers to it. */
    case StillReferenced;

    /** Whether other features refer to the organization is not known. */
    case ReferencesUnavailable;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
