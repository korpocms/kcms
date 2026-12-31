<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum EntryAtRefused implements EntryAtFailure
{
    /** Nothing has these names, or the principal may not read it (ADR 039). */
    case UnknownEntry;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
