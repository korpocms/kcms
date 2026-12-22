<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum OccurrencesFailure implements Failure
{
    /** A series has more dates than can be expanded; the error is logged. */
    case TooManyOccurrences;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
