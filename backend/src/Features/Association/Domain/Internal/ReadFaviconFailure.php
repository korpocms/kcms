<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ReadFaviconFailure implements Failure
{
    /** No favicon is set. */
    case NotSet;

    /** The favicon could not be read; the error is logged. */
    case StorageFailed;
}
