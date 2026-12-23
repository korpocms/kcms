<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the figures of a request could not be added to its aggregate.
 */
enum AddAggregateFailure implements Failure
{
    /** The store, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the figures, such as for a missing table. */
    case FiguresRefused;
}
