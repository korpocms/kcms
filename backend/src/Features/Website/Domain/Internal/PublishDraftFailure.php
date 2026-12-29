<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum PublishDraftFailure implements Failure
{
    /** The page does not exist or has no such revision. */
    case UnknownRevision;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
