<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RemovePageFailure implements Failure
{
    case UnknownPage;

    case IsPublished;

    case IsHomepage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
