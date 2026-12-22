<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum UsageRefused implements UsageFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
