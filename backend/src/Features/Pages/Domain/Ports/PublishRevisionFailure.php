<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum PublishRevisionFailure implements Failure
{
    /** The page has no such revision. */
    case UnknownRevision;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
