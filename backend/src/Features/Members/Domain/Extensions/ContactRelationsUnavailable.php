<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

enum ContactRelationsUnavailable implements Failure
{
    /** The feature that knows the relations could not read them. */
    case Failed;
}
