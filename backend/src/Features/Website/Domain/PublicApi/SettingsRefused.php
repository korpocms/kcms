<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum SettingsRefused implements SettingsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
