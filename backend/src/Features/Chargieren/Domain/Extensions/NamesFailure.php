<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum NamesFailure implements Failure
{
    /** The feature that owns members could not read them. */
    case Failed;
}
