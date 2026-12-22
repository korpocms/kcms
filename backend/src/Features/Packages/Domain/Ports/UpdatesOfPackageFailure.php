<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum UpdatesOfPackageFailure implements Failure
{
    /** The database could not be used. */
    case DatabaseFailed;

    /** A stored update has a missing or invalid column. */
    case CorruptRecord;
}
