<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum OfMemberFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** A stored affiliation breaks the rules of the model; the details are logged. */
    case CorruptRecord;
}
