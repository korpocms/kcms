<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\PublicApi;

enum ListRefused implements ListFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
