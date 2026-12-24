<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the checked-hour marker could not be moved.
 */
enum MarkCheckedFailure implements Failure
{
    /** The store, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the marker, such as for a missing table. */
    case MarkerRefused;
}
