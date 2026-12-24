<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

enum SaveSettingsRefused implements SaveSettingsFailure
{
    /** The retention lies outside 1 to 120 months. */
    case RetentionOutOfRange;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
