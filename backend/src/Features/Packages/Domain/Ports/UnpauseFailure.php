<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update pause did not end.
 */
enum UnpauseFailure implements Failure
{
    /** The update pause file could not be deleted. */
    case FileNotDeleted;
}
