<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum NodeAtFailure implements Failure
{
    /** Nothing has these names, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
