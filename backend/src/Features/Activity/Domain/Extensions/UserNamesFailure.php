<?php

declare(strict_types=1);

namespace Kcms\Features\Activity\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum UserNamesFailure implements Failure
{
    /** The feature that owns accounts could not read their names. */
    case Failed;
}
