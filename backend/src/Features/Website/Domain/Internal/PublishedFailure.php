<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum PublishedFailure implements Failure
{
    case NotFound;
    case ContentUnreadable;
    case DatabaseFailed;
}
