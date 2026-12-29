<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum FaviconLookupFailure implements Failure
{
    /** No favicon is set. */
    case NotSet;

    /** The favicon could not be read; the error is logged. */
    case StorageFailed;
}
