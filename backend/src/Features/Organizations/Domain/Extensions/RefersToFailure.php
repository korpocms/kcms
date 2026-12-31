<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum RefersToFailure implements Failure
{
    /** A feature that may refer to the organization could not tell. */
    case Failed;
}
