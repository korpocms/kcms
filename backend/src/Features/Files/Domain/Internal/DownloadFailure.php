<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum DownloadFailure implements Failure
{
    /** No file has this ID, or the principal may not read it (ADR 039). */
    case UnknownFile;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
