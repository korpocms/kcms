<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum LoadItemFailure implements Failure
{
    case StoreUnavailable;
}
