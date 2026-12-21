<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum FindUpdateFailure implements Failure
{
    /** No update has the ID. */
    case NotFound;

    /** The database could not be used. */
    case DatabaseFailed;

    /** The stored update has a missing or invalid column. */
    case CorruptRecord;
}
