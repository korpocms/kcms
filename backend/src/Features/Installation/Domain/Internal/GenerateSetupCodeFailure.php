<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum GenerateSetupCodeFailure implements Failure
{
    /** The system could not provide random numbers. */
    case RandomnessFailed;
}
