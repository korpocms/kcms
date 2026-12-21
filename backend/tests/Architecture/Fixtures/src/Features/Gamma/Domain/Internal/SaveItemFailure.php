<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

// Allowed: a plain failure enum.
enum SaveItemFailure implements Failure
{
    case StoreUnavailable;
}
