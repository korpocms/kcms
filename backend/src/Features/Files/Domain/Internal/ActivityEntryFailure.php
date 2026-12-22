<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum ActivityEntryFailure implements Failure
{
    /** The system could not provide random bytes for the ID. */
    case RandomnessFailed;

    /** The retention could not be read; the error is logged. */
    case DatabaseFailed;
}
