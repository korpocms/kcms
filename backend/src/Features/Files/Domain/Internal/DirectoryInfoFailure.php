<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DirectoryInfoFailure implements Failure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** The groups could not be read; the error is logged. */
    case GroupsFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
