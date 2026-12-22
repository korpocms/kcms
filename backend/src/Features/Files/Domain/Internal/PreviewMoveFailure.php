<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum PreviewMoveFailure implements Failure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The principal may read the items but not move them there. */
    case NotPermitted;

    /** A directory would move into itself or below itself. */
    case IntoOwnSubtree;

    /** The groups could not be read; the error is logged. */
    case GroupsFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
