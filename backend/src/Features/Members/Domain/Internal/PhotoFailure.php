<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum PhotoFailure implements Failure
{
    case UnknownMember;

    /** The member has no photo. */
    case NoPhoto;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The file could not be read or written; the error is logged. */
    case StorageFailed;
}
