<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum ReadLogFailure implements Failure
{
    /** The store of the reader, such as the database, cannot be reached. */
    case StoreUnreachable;

    /** The store refused the query. */
    case QueryFailed;

    /** A stored entry cannot be read back, such as a context that is no JSON object. */
    case EntryUnreadable;
}
