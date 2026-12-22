<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum OverviewFailure implements Failure
{
    /** Members or the writer could not be read; the error is logged. */
    case Failed;
}
