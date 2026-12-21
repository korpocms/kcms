<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum CheckPasswordFailure implements Failure
{
    case TooShort;
    case TooLong;
}
