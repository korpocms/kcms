<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update mode was not changed. The old one stays.
 */
enum ChangeUpdateModeFailure implements Failure
{
    /** The mode could not be stored; the error is logged. */
    case StorageFailed;
}
