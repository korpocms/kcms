<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum ReplaceFailure implements Failure
{
    /** The member has another affiliation with the organization. */
    case AlreadyAffiliated;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
