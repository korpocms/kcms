<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update pause file could not be deleted.
 */
enum RemoveUpdatePauseFailure implements Failure
{
    case FileNotDeleted;
}
