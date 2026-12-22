<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum NamesOfFailure implements Failure
{
    /** The names could not be read; the error is logged where it happened. */
    case Failed;
}
