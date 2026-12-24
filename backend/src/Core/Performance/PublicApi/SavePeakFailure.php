<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the peak of parallel requests of an hour could not be stored.
 */
enum SavePeakFailure implements Failure
{
    /** The store, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the peak, such as for a missing table. */
    case PeakRefused;
}
