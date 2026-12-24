<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum ReadLogChannelsFailure implements Failure
{
    /** The store of the reader, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the query. */
    case QueryFailed;
}
