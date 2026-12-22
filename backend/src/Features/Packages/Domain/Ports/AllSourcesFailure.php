<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum AllSourcesFailure implements Failure
{
    /** The configuration file of the sources exists, but cannot be read. */
    case ConfigurationUnreadable;

    /** The configuration file of the sources is no valid list of sources. */
    case ConfigurationInvalid;

    /** A stored source has a missing or invalid column. */
    case CorruptRecord;

    /** The system could not provide random bytes for the id of a new source. */
    case RandomnessFailed;

    /** The database could not be used. */
    case DatabaseFailed;
}
