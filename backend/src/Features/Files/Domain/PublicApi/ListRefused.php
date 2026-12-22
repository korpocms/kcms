<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum ListRefused implements ListFailure
{
    /** No directory has this ID, or the principal may not read it (ADR 039). */
    case UnknownDirectory;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
