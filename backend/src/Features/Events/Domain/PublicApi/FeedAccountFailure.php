<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum FeedAccountFailure implements Failure
{
    /** No account has this feed token. */
    case UnknownToken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
