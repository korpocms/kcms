<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum NamesOfFailure implements Failure
{
    /** The features that own the names could not read them. */
    case Failed;
}
