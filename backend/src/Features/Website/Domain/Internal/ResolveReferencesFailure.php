<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ResolveReferencesFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
