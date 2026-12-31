<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum PositionsFailure implements Failure
{
    /** The caller may not read them; the caller should hold distributionLists.view. */
    case Denied;

    /** The owning feature could not read them; the error is logged. */
    case Failed;
}
