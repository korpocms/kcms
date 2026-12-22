<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum PreviewDeleteFailure implements Failure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The principal may read the items but not delete them. */
    case NotPermitted;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
