<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the caller's address is not known.
 */
enum CurrentContactFailure implements Failure
{
    /** The request has no signed-in user. */
    case NoUser;

    /** The user could not be read; the error is logged. */
    case Unavailable;
}
