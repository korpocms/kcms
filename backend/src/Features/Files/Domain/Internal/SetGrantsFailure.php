<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SetGrantsFailure implements Failure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** The principal may read the directory but not change its grants. */
    case NotPermitted;

    /** A group is neither a position nor a status, or is unknown and not granted already. */
    case UnknownGroup;

    /** The groups could not be read; the error is logged. */
    case GroupsFailed;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
