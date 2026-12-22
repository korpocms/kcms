<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum WriteLogFailure implements Failure
{
    /** The store of the sink, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the entries. */
    case EntriesRefused;
}
