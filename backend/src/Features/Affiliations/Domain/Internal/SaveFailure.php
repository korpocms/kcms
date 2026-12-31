<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveFailure implements Failure
{
    /** The member has no affiliation with the ID to change. */
    case UnknownAffiliation;

    /** The member has another affiliation with the organization. */
    case AlreadyAffiliated;

    /** More steps than Affiliation::MAX_STEPS. */
    case TooManySteps;

    /** A step lies after the semester the affiliation ended in. */
    case StepAfterEnd;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;
}
