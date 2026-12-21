<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

enum LockSetupRecordFailure implements Failure
{
    case DirectoryNotCreated;

    /** The lock file cannot be opened or locked. */
    case LockUnavailable;
}
