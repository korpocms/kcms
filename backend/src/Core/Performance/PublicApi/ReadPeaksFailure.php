<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the hourly peaks of parallel requests could not be read.
 */
enum ReadPeaksFailure implements Failure
{
    /** The store, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the query, such as for a missing table. */
    case QueryFailed;

    /** A stored row cannot be read back. */
    case RowUnreadable;
}
