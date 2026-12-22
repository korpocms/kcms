<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum GrantsForFailure implements Failure
{
    /** The source could not read what it grants. */
    case SourceFailed;
}
