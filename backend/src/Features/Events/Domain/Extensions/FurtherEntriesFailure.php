<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum FurtherEntriesFailure implements Failure
{
    /** The other feature could not read its dates; the error is logged. */
    case Failed;
}
