<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum AddFailure implements Failure
{
    /** The member has another affiliation with the organization. */
    case AlreadyAffiliated;

    /** More steps than Affiliation::MAX_STEPS. */
    case TooManySteps;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;
}
