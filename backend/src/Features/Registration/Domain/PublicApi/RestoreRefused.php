<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

enum RestoreRefused implements RestoreFailure
{
    /** No archived request has this ID. */
    case UnknownRequest;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
