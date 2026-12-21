<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum SetupStatusFailure implements Failure
{
    /** The setup record or the setup code file could not be read or written; the error is logged. */
    case StorageFailed;

    /** The system could not provide random numbers for a new setup code. */
    case RandomnessFailed;
}
