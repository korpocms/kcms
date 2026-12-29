<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

enum RemoveMediaRefused implements RemoveMediaFailure
{
    case UnknownImage;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
