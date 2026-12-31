<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RemoveFailure implements Failure
{
    /** The member has no affiliation with the ID. */
    case UnknownAffiliation;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
