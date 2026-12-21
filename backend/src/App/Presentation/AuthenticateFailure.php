<?php

declare(strict_types=1);

namespace Kcms\App\Presentation;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the principal of a request could not be resolved. The request is
 * answered with 500.
 */
enum AuthenticateFailure implements Failure
{
    /** A stored user ID is no valid user reference. */
    case CorruptUserId;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
