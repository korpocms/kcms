<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum NameFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
