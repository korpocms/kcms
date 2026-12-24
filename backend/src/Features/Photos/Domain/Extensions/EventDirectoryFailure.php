<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum EventDirectoryFailure implements Failure
{
    /** The feature that owns events could not read them. */
    case Failed;
}
