<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum SaveUpdateFailure implements Failure
{
    /** The database could not be used. */
    case DatabaseFailed;

    /** The index entry or the progress cannot be written as JSON, for example a path that is no UTF-8. */
    case NotEncodable;
}
