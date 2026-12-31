<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DateBySlugFailure implements Failure
{
    /** No Chargiertermin has this slug. */
    case UnknownDate;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
