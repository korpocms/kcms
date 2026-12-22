<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum PreviewDeleteRefused implements PreviewDeleteFailure
{
    /** No directory or file has this ID, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
