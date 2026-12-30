<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Core\Result\PublicApi\Failure;

enum ApplyImportFailure implements Failure
{
    /** No random ID could be made for a new colour or organization. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
