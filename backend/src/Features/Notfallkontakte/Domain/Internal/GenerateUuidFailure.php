<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum GenerateUuidFailure implements Failure
{
    /** The system could not provide random bytes. */
    case RandomnessFailed;
}
